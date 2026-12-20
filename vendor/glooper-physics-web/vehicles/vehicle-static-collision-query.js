import { VehicleCollisionPrimitiveKind, } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsCollisionMath } from "../collision/physics-collision-math.js";
import { PhysicsCollisionShapeKind } from "../collision/physics-collision-geometry.js";
import { PHYSICS_NUMERIC_CONTRACT } from "../core/physics-id.js";
import { PhysicsSweepMath } from "../collision/physics-sweep-math.js";
import { PhysicsBoxConfig, PhysicsSphereConfig, PhysicsTriangleConfig, } from "../collision/physics-collision-geometry.js";
export { VehicleCollisionPrimitiveKind };
export class VehicleStaticCollisionContact {
    point;
    normal;
    depth;
    vehicleSurfaceId;
    worldSurfaceId;
    vehiclePrimitiveKind;
    vehiclePrimitiveIndex;
    travelDistance;
    vehiclePieceId;
    constructor(point, normal, depth, vehicleSurfaceId, worldSurfaceId, vehiclePrimitiveKind, vehiclePrimitiveIndex, travelDistance, vehiclePieceId = 0) {
        this.point = point;
        this.normal = normal;
        this.depth = depth;
        this.vehicleSurfaceId = vehicleSurfaceId;
        this.worldSurfaceId = worldSurfaceId;
        this.vehiclePrimitiveKind = vehiclePrimitiveKind;
        this.vehiclePrimitiveIndex = vehiclePrimitiveIndex;
        this.travelDistance = travelDistance;
        this.vehiclePieceId = vehiclePieceId;
    }
}
export class VehicleStaticCollisionQueryDiagnostics {
    vehicleSphereCount;
    triangleCandidateCount;
    sphereTriangleNarrowPhaseTests;
    worldSphereCount;
    sphereSphereNarrowPhaseTests;
    vehicleSurfaceCandidateTests;
    contactCount;
    elapsedMilliseconds;
    constructor(vehicleSphereCount, triangleCandidateCount, sphereTriangleNarrowPhaseTests, worldSphereCount, sphereSphereNarrowPhaseTests, vehicleSurfaceCandidateTests, contactCount, elapsedMilliseconds) {
        this.vehicleSphereCount = vehicleSphereCount;
        this.triangleCandidateCount = triangleCandidateCount;
        this.sphereTriangleNarrowPhaseTests = sphereTriangleNarrowPhaseTests;
        this.worldSphereCount = worldSphereCount;
        this.sphereSphereNarrowPhaseTests = sphereSphereNarrowPhaseTests;
        this.vehicleSurfaceCandidateTests = vehicleSurfaceCandidateTests;
        this.contactCount = contactCount;
        this.elapsedMilliseconds = elapsedMilliseconds;
    }
}
export class VehicleStaticCollisionContactBuffer {
    capacity;
    values;
    count = 0;
    constructor(capacity) {
        this.capacity = capacity;
        if (!Number.isInteger(capacity) || capacity <= 0) {
            throw new RangeError("capacity is invalid.");
        }
        this.values = new Array(capacity);
    }
    reset() { this.count = 0; }
    getAt(index) {
        const value = this.values[index];
        if (value === undefined || index < 0 || index >= this.count) {
            throw new RangeError("Static vehicle contact index is invalid.");
        }
        return value;
    }
    insertSorted(contact) {
        let insert = this.count;
        while (insert > 0 && compareStaticContact(contact, this.getAt(insert - 1)) < 0)
            insert -= 1;
        if (insert >= this.capacity)
            return;
        const last = Math.min(this.count, this.capacity - 1);
        for (let index = last; index > insert; index -= 1) {
            const previous = this.values[index - 1];
            if (previous !== undefined)
                this.values[index] = previous;
        }
        this.values[insert] = contact;
        if (this.count < this.capacity)
            this.count += 1;
    }
    trimAfterDistance(maximumDistance) {
        while (this.count > 0 && this.getAt(this.count - 1).travelDistance > maximumDistance) {
            this.count -= 1;
        }
    }
}
export class VehicleStaticCollisionQueryResult {
    requestedTravelDistance;
    travelDistance;
    travelFraction;
    contacts;
    constructor(requestedTravelDistance, travelDistance, travelFraction, contacts) {
        this.requestedTravelDistance = requestedTravelDistance;
        this.travelDistance = travelDistance;
        this.travelFraction = travelFraction;
        this.contacts = contacts;
    }
    get hasCollision() { return this.contacts.count > 0; }
}
const VEHICLE_QUERY_DISTANCE_EPSILON = 0.00001;
const VEHICLE_QUERY_SIMULTANEOUS_TOLERANCE = 0.0005;
const VEHICLE_QUERY_BUFFER_COUNT = 16;
const BODY_BOX_TRIANGLE_TOLERANCE = Math.fround(0.001);
const BOX_TRIANGLE_INDICES = new Int8Array([
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4,
    3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
]);
export class VehicleStaticCollisionQuery {
    queryBuffers;
    nextQueryBuffer = 0;
    constructor(maximumContacts) {
        if (!Number.isInteger(maximumContacts) || maximumContacts <= 0) {
            throw new RangeError("maximumContacts is invalid.");
        }
        this.queryBuffers = new Array(VEHICLE_QUERY_BUFFER_COUNT);
        for (let index = 0; index < VEHICLE_QUERY_BUFFER_COUNT; index += 1) {
            this.queryBuffers[index] = new VehicleStaticCollisionContactBuffer(maximumContacts);
        }
    }
    query(world, transformOrBody, geometry, displacement, observer) {
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        if (transformOrBody === null || transformOrBody === undefined)
            throw new TypeError("body or transform is required.");
        const body = transformOrBody instanceof PhysicsTransform ? null : transformOrBody;
        const transform = transformOrBody instanceof PhysicsTransform ? transformOrBody : transformOrBody.state.transform;
        if (geometry === null || geometry === undefined)
            throw new TypeError("geometry is required.");
        if (!transform.isFinite)
            throw new RangeError("transform is invalid.");
        if (!displacement.isFinite)
            throw new RangeError("displacement is invalid.");
        const queryStart = observer !== null ? Date.now() : 0;
        const travelDistance = displacement.length();
        const direction = travelDistance > VEHICLE_QUERY_DISTANCE_EPSILON
            ? PhysicsVector3.divide(displacement, travelDistance)
            : PhysicsVector3.zero;
        const contacts = this.acquireQueryBuffer();
        let validSphereCount = 0;
        for (let index = 0; index < geometry.collisionSpheres.length; index += 1) {
            const sphere = geometry.collisionSpheres[index];
            if (sphere !== undefined && sphere.radius > 0 && sphere.center.isFinite)
                validSphereCount += 1;
        }
        const worldSphereCount = this.collectWorldSphereCandidates(world, transform, geometry, displacement, travelDistance);
        let triangleCandidateCount = 0;
        let sphereTriangleTests = 0;
        let sphereSphereTests = 0;
        if (validSphereCount > 0) {
            const bounds = this.collectVehicleSweepBounds(transform, geometry, displacement);
            triangleCandidateCount = world.collectTriangles(bounds.minimum, bounds.maximum);
            const counts = this.addVehicleSphereContacts(world, transform, geometry, direction, travelDistance, triangleCandidateCount, worldSphereCount, contacts);
            sphereTriangleTests = counts.triangleTests;
            sphereSphereTests = counts.sphereTests;
        }
        else if (body !== null && geometry.useBodyBoxForStaticTriangleCollision &&
            body.config.shapeKind === PhysicsCollisionShapeKind.box && geometry.collisionBoxes.length === 1) {
            const start = body.state.transform;
            const end = new PhysicsTransform(PhysicsVector3.add(start.position, displacement), start.basis);
            const startBounds = PhysicsCollisionMath.getBodyBoundsAtTransform(body, start);
            const endBounds = PhysicsCollisionMath.getBodyBoundsAtTransform(body, end);
            triangleCandidateCount = world.collectTriangles(minVector(startBounds.minimum, endBounds.minimum), maxVector(startBounds.maximum, endBounds.maximum));
            const overlaps = this.addBodyBoxContactsAtTransform(world, body, geometry, start, 0, triangleCandidateCount, contacts);
            if (!overlaps && travelDistance > VEHICLE_QUERY_DISTANCE_EPSILON) {
                this.addBodyBoxContactsAtTransform(world, body, geometry, end, travelDistance, triangleCandidateCount, contacts);
            }
        }
        this.addWorldSphereAgainstVehicleSurfaces(world, transform, geometry, displacement, direction, travelDistance, worldSphereCount, contacts);
        if (observer !== null) {
            observer.record(new VehicleStaticCollisionQueryDiagnostics(validSphereCount, triangleCandidateCount, sphereTriangleTests, worldSphereCount, sphereSphereTests, BigInt(worldSphereCount * (geometry.collisionTriangles.length +
                geometry.collisionBoxes.length * (BOX_TRIANGLE_INDICES.length / 3))), contacts.count, observer !== null ? Date.now() - queryStart : 0));
        }
        if (contacts.count === 0) {
            return new VehicleStaticCollisionQueryResult(travelDistance, travelDistance, 1, contacts);
        }
        const earliestDistance = contacts.getAt(0).travelDistance;
        const tolerance = Math.max(VEHICLE_QUERY_SIMULTANEOUS_TOLERANCE, travelDistance * 0.00001);
        contacts.trimAfterDistance(earliestDistance + tolerance);
        const fraction = travelDistance > VEHICLE_QUERY_DISTANCE_EPSILON
            ? clamp(earliestDistance / travelDistance, 0, 1)
            : 0;
        return new VehicleStaticCollisionQueryResult(travelDistance, earliestDistance, fraction, contacts);
    }
    addBodyBoxContactsAtTransform(world, body, geometry, transform, travelDistance, triangleCount, destination) {
        let found = false;
        const box = geometry.collisionBoxes[0];
        for (let index = 0; index < triangleCount; index += 1) {
            const result = PhysicsCollisionMath.tryBodyTriangleAtTransform(body, transform, world.getCollectedTriangle(index), BODY_BOX_TRIANGLE_TOLERANCE);
            if (result === null)
                continue;
            found = true;
            const contact = result.contact;
            destination.insertSorted(new VehicleStaticCollisionContact(contact.point, contact.normal, contact.penetrationDepth, contact.bodySurfaceId, contact.counterpartSurfaceId, VehicleCollisionPrimitiveKind.box, 0, travelDistance, box.pieceId));
        }
        return found;
    }
    collectVehicleSweepBounds(transform, geometry, displacement) {
        const floatMaximum = PHYSICS_NUMERIC_CONTRACT.floatMaximum;
        let minimum = new PhysicsVector3(floatMaximum, floatMaximum, floatMaximum);
        let maximum = new PhysicsVector3(-floatMaximum, -floatMaximum, -floatMaximum);
        for (let index = 0; index < geometry.collisionSpheres.length; index += 1) {
            const sphere = geometry.collisionSpheres[index];
            if (sphere === undefined || sphere.radius <= 0 || !sphere.center.isFinite)
                continue;
            const center = transform.transformPoint(sphere.center);
            const end = PhysicsVector3.add(center, displacement);
            const radius = new PhysicsVector3(sphere.radius, sphere.radius, sphere.radius);
            minimum = minVector(minimum, subtractVector(minVector(center, end), radius));
            maximum = maxVector(maximum, addVector(maxVector(center, end), radius));
        }
        return { minimum, maximum };
    }
    collectWorldSphereCandidates(world, transform, geometry, displacement, travelDistance) {
        if (world.sphereCount === 0)
            return 0;
        const center = PhysicsVector3.add(transform.transformPoint(geometry.boundsCenter), PhysicsVector3.multiply(displacement, 0.5));
        const radiusValue = geometry.boundsRadius + travelDistance * 0.5 + world.cellSize;
        const radius = new PhysicsVector3(radiusValue, radiusValue, radiusValue);
        return world.collectSpheres(PhysicsVector3.subtract(center, radius), PhysicsVector3.add(center, radius));
    }
    addVehicleSphereContacts(world, transform, geometry, direction, travelDistance, triangleCandidateCount, worldSphereCount, destination) {
        let triangleTests = 0;
        let sphereTests = 0;
        const travel = PhysicsVector3.multiply(direction, travelDistance);
        for (let sphereIndex = 0; sphereIndex < geometry.collisionSpheres.length; sphereIndex += 1) {
            const sphere = geometry.collisionSpheres[sphereIndex];
            if (sphere === undefined || sphere.radius <= 0 || !sphere.center.isFinite)
                continue;
            const center = transform.transformPoint(sphere.center);
            const end = PhysicsVector3.add(center, travel);
            const radius = new PhysicsVector3(sphere.radius, sphere.radius, sphere.radius);
            const sweepMinimum = PhysicsVector3.subtract(minVector(center, end), radius);
            const sweepMaximum = PhysicsVector3.add(maxVector(center, end), radius);
            let nearest = null;
            for (let candidateIndex = 0; candidateIndex < triangleCandidateCount; candidateIndex += 1) {
                const triangle = world.getCollectedTriangle(candidateIndex);
                if (!triangleBoundsIntersect(sweepMinimum, sweepMaximum, triangle))
                    continue;
                triangleTests += 1;
                const hit = PhysicsSweepMath.trySweepSphereAgainstTriangle(center, direction, travelDistance, sphere.radius, triangle);
                if (hit !== null && (nearest === null || hit.distance < nearest.distance))
                    nearest = hit;
            }
            for (let worldSphereIndex = 0; worldSphereIndex < worldSphereCount; worldSphereIndex += 1) {
                const worldSphere = world.getCollectedSphere(worldSphereIndex);
                const worldRadius = new PhysicsVector3(worldSphere.radius, worldSphere.radius, worldSphere.radius);
                if (!boundsIntersect(sweepMinimum, sweepMaximum, PhysicsVector3.subtract(worldSphere.center, worldRadius), PhysicsVector3.add(worldSphere.center, worldRadius)))
                    continue;
                sphereTests += 1;
                const hit = PhysicsSweepMath.trySweepSphereAgainstSphere(center, direction, travelDistance, sphere.radius, worldSphere);
                if (hit !== null && (nearest === null || hit.distance < nearest.distance))
                    nearest = hit;
            }
            if (nearest !== null) {
                destination.insertSorted(new VehicleStaticCollisionContact(nearest.point, normalizeOrFallback(nearest.normal, PhysicsVector3.negate(direction)), nearest.depth, sphere.surfaceId, nearest.surfaceId, VehicleCollisionPrimitiveKind.sphere, sphereIndex, nearest.distance, sphere.pieceId));
            }
        }
        return { triangleTests, sphereTests };
    }
    addWorldSphereAgainstVehicleSurfaces(world, transform, geometry, displacement, direction, travelDistance, worldSphereCount, destination) {
        if (worldSphereCount === 0 ||
            (geometry.collisionTriangles.length === 0 && geometry.collisionBoxes.length === 0))
            return;
        const relativeDirection = travelDistance > VEHICLE_QUERY_DISTANCE_EPSILON
            ? PhysicsVector3.negate(direction)
            : PhysicsVector3.zero;
        for (let sphereIndex = 0; sphereIndex < worldSphereCount; sphereIndex += 1) {
            const sphere = world.getCollectedSphere(sphereIndex);
            this.tryAddNearestTriangleContact(sphere, transform, geometry, displacement, relativeDirection, travelDistance, destination);
            this.tryAddNearestBoxContact(sphere, transform, geometry, displacement, relativeDirection, travelDistance, destination);
        }
    }
    tryAddNearestTriangleContact(sphere, transform, geometry, displacement, relativeDirection, travelDistance, destination) {
        let nearest = null;
        let metadata = null;
        for (let index = 0; index < geometry.collisionTriangles.length; index += 1) {
            const local = geometry.collisionTriangles[index];
            if (local === undefined)
                continue;
            const worldTriangle = createWorldTriangle(local, transform);
            const hit = PhysicsSweepMath.trySweepSphereAgainstTriangle(sphere.center, relativeDirection, travelDistance, sphere.radius, worldTriangle);
            if (hit === null || (nearest !== null && hit.distance >= nearest.distance))
                continue;
            nearest = hit;
            metadata = {
                surfaceId: local.surfaceId,
                pieceId: local.pieceId,
                kind: VehicleCollisionPrimitiveKind.triangle,
                primitiveIndex: index,
            };
        }
        if (nearest !== null && metadata !== null) {
            addVehicleSurfaceContact(sphere, displacement, travelDistance, nearest, metadata, destination);
        }
    }
    tryAddNearestBoxContact(sphere, transform, geometry, displacement, relativeDirection, travelDistance, destination) {
        let nearest = null;
        let metadata = null;
        for (let boxIndex = 0; boxIndex < geometry.collisionBoxes.length; boxIndex += 1) {
            const box = geometry.collisionBoxes[boxIndex];
            if (box === undefined)
                continue;
            const minimum = PhysicsVector3.subtract(box.center, box.halfExtents);
            const maximum = PhysicsVector3.add(box.center, box.halfExtents);
            for (let triangleIndex = 0; triangleIndex < BOX_TRIANGLE_INDICES.length; triangleIndex += 3) {
                const a = BOX_TRIANGLE_INDICES[triangleIndex];
                const b = BOX_TRIANGLE_INDICES[triangleIndex + 1];
                const c = BOX_TRIANGLE_INDICES[triangleIndex + 2];
                if (a === undefined || b === undefined || c === undefined)
                    continue;
                const triangle = createBoxWorldTriangle(box, transform, minimum, maximum, a, b, c);
                const hit = PhysicsSweepMath.trySweepSphereAgainstTriangle(sphere.center, relativeDirection, travelDistance, sphere.radius, triangle);
                if (hit === null || (nearest !== null && hit.distance >= nearest.distance))
                    continue;
                nearest = hit;
                metadata = {
                    surfaceId: box.surfaceId,
                    pieceId: box.pieceId,
                    kind: VehicleCollisionPrimitiveKind.box,
                    primitiveIndex: boxIndex,
                };
            }
        }
        if (nearest !== null && metadata !== null) {
            addVehicleSurfaceContact(sphere, displacement, travelDistance, nearest, metadata, destination);
        }
    }
    acquireQueryBuffer() {
        const result = this.queryBuffers[this.nextQueryBuffer];
        if (result === undefined)
            throw new Error("Vehicle collision query buffer is unavailable.");
        this.nextQueryBuffer = (this.nextQueryBuffer + 1) % this.queryBuffers.length;
        result.reset();
        return result;
    }
}
function compareStaticContact(first, second) {
    if (first.travelDistance !== second.travelDistance) {
        return first.travelDistance < second.travelDistance ? -1 : 1;
    }
    if (first.vehiclePrimitiveKind !== second.vehiclePrimitiveKind) {
        return first.vehiclePrimitiveKind - second.vehiclePrimitiveKind;
    }
    return first.vehiclePrimitiveIndex - second.vehiclePrimitiveIndex;
}
function createWorldTriangle(local, transform) {
    return new PhysicsTriangleConfig(transform.transformPoint(local.a), transform.transformPoint(local.b), transform.transformPoint(local.c), local.surfaceId, local.pieceId);
}
function createBoxWorldTriangle(box, transform, minimum, maximum, a, b, c) {
    return new PhysicsTriangleConfig(transform.transformPoint(getBoxCorner(a, minimum, maximum)), transform.transformPoint(getBoxCorner(b, minimum, maximum)), transform.transformPoint(getBoxCorner(c, minimum, maximum)), box.surfaceId, box.pieceId);
}
function addVehicleSurfaceContact(worldSphere, displacement, travelDistance, hit, triangle, destination) {
    const fraction = travelDistance > VEHICLE_QUERY_DISTANCE_EPSILON
        ? hit.distance / travelDistance
        : 0;
    destination.insertSorted(new VehicleStaticCollisionContact(PhysicsVector3.add(hit.point, PhysicsVector3.multiply(displacement, fraction)), normalizeOrFallback(PhysicsVector3.negate(hit.normal), displacement), hit.depth, triangle.surfaceId, worldSphere.surfaceId, triangle.kind, triangle.primitiveIndex, hit.distance, triangle.pieceId));
}
function getBoxCorner(index, minimum, maximum) {
    switch (index) {
        case 0: return new PhysicsVector3(minimum.x, minimum.y, minimum.z);
        case 1: return new PhysicsVector3(maximum.x, minimum.y, minimum.z);
        case 2: return new PhysicsVector3(maximum.x, maximum.y, minimum.z);
        case 3: return new PhysicsVector3(minimum.x, maximum.y, minimum.z);
        case 4: return new PhysicsVector3(minimum.x, minimum.y, maximum.z);
        case 5: return new PhysicsVector3(maximum.x, minimum.y, maximum.z);
        case 6: return new PhysicsVector3(maximum.x, maximum.y, maximum.z);
        default: return new PhysicsVector3(minimum.x, maximum.y, maximum.z);
    }
}
function minVector(first, second) {
    return new PhysicsVector3(Math.min(first.x, second.x), Math.min(first.y, second.y), Math.min(first.z, second.z));
}
function maxVector(first, second) {
    return new PhysicsVector3(Math.max(first.x, second.x), Math.max(first.y, second.y), Math.max(first.z, second.z));
}
function addVector(first, second) {
    return PhysicsVector3.add(first, second);
}
function subtractVector(first, second) {
    return PhysicsVector3.subtract(first, second);
}
function boundsIntersect(firstMinimum, firstMaximum, secondMinimum, secondMaximum) {
    return firstMinimum.x <= secondMaximum.x && firstMaximum.x >= secondMinimum.x &&
        firstMinimum.y <= secondMaximum.y && firstMaximum.y >= secondMinimum.y &&
        firstMinimum.z <= secondMaximum.z && firstMaximum.z >= secondMinimum.z;
}
function triangleBoundsIntersect(minimum, maximum, triangle) {
    return boundsIntersect(minimum, maximum, minVector(triangle.a, minVector(triangle.b, triangle.c)), maxVector(triangle.a, maxVector(triangle.b, triangle.c)));
}
function normalizeOrFallback(value, fallback) {
    if (value.lengthSquared() > 0.0000000001)
        return PhysicsVector3.normalize(value);
    if (fallback.lengthSquared() > 0.0000000001)
        return PhysicsVector3.normalize(fallback);
    return PhysicsVector3.unitY;
}
function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}
