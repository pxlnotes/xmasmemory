import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PHYSICS_NUMERIC_CONTRACT } from "../core/physics-id.js";
import { PhysicsAabb } from "./physics-aabb.js";
import { PhysicsCollisionShapeKind, } from "./physics-collision-geometry.js";
import { PhysicsContact, PhysicsContactKind } from "./physics-contact.js";
const COLLISION_EPSILON = Math.fround(0.0000001);
const SUPPORT_PROJECTION_EPSILON = Math.fround(0.001);
export class PhysicsCollisionMath {
    constructor() { }
    static getBodyBounds(body) {
        return PhysicsCollisionMath.getBodyBoundsAtTransform(body, body.state.transform);
    }
    static getBodyBoundsAtTransform(body, transform) {
        const shape = createBodyShape(body, transform);
        if (shape.kind === PhysicsCollisionShapeKind.sphere) {
            const radius = new PhysicsVector3(shape.radius, shape.radius, shape.radius);
            return new PhysicsAabb(PhysicsVector3.subtract(shape.center, radius), PhysicsVector3.add(shape.center, radius));
        }
        const half = shape.kind === PhysicsCollisionShapeKind.ellipsoid ? shape.radii : shape.halfExtents;
        const f = Math.fround;
        const worldHalf = new PhysicsVector3(f(f(f(Math.abs(shape.axisX.x) * half.x) + f(Math.abs(shape.axisY.x) * half.y)) + f(Math.abs(shape.axisZ.x) * half.z)), f(f(f(Math.abs(shape.axisX.y) * half.x) + f(Math.abs(shape.axisY.y) * half.y)) + f(Math.abs(shape.axisZ.y) * half.z)), f(f(f(Math.abs(shape.axisX.z) * half.x) + f(Math.abs(shape.axisY.z) * half.y)) + f(Math.abs(shape.axisZ.z) * half.z)));
        return new PhysicsAabb(PhysicsVector3.subtract(shape.center, worldHalf), PhysicsVector3.add(shape.center, worldHalf));
    }
    static tryBodyTriangle(body, triangle, tolerance = 0, bodyBounds = PhysicsCollisionMath.getBodyBounds(body)) {
        return PhysicsCollisionMath.tryBodyTriangleAtTransform(body, body.state.transform, triangle, tolerance, bodyBounds);
    }
    static tryBodyTriangleAtTransform(body, transform, triangle, tolerance = 0, bodyBounds = PhysicsCollisionMath.getBodyBoundsAtTransform(body, transform)) {
        if (!bodyBounds.intersects(PhysicsAabb.fromTriangle(triangle), tolerance))
            return null;
        const shape = createBodyShape(body, transform);
        if (shape.kind === PhysicsCollisionShapeKind.ellipsoid) {
            return tryEllipsoidTriangle(body, shape, triangle, tolerance);
        }
        if (shape.kind !== PhysicsCollisionShapeKind.sphere) {
            return tryBoxTriangle(body, shape, triangle, tolerance);
        }
        const closest = closestPointOnTriangle(shape.center, triangle.a, triangle.b, triangle.c);
        const radius = shape.radius;
        const offset = PhysicsVector3.subtract(shape.center, closest);
        const distanceSquared = offset.lengthSquared();
        const acceptedRadius = radius + tolerance;
        if (distanceSquared > acceptedRadius * acceptedRadius)
            return null;
        const distance = Math.sqrt(Math.max(0, distanceSquared));
        let normal;
        if (distance > COLLISION_EPSILON) {
            normal = PhysicsVector3.divide(offset, distance);
        }
        else {
            normal = PhysicsVector3.normalize(PhysicsVector3.cross(PhysicsVector3.subtract(triangle.b, triangle.a), PhysicsVector3.subtract(triangle.c, triangle.a)));
            const triangleCenter = PhysicsVector3.divide(PhysicsVector3.add(triangle.a, PhysicsVector3.add(triangle.b, triangle.c)), 3);
            if (PhysicsVector3.dot(normal, PhysicsVector3.subtract(shape.center, triangleCenter)) < 0) {
                normal = PhysicsVector3.negate(normal);
            }
        }
        return {
            contact: new PhysicsContact(PhysicsContactKind.staticTriangle, body.id, 0n, closest, normal, Math.max(0, radius - distance), body.config.surfaceId, triangle.surfaceId),
        };
    }
    static tryBodySphere(body, sphere, tolerance = 0, bodyBounds = PhysicsCollisionMath.getBodyBounds(body)) {
        if (!bodyBounds.intersects(PhysicsAabb.fromSphere(sphere), tolerance))
            return null;
        const shape = createBodyShape(body);
        if (shape.kind === PhysicsCollisionShapeKind.ellipsoid) {
            return tryDynamicEllipsoidStaticSphere(body, shape, sphere, tolerance);
        }
        if (shape.kind === PhysicsCollisionShapeKind.sphere) {
            const offset = PhysicsVector3.subtract(shape.center, sphere.center);
            const distanceSquared = offset.lengthSquared();
            const combinedRadius = shape.radius + sphere.radius;
            const allowedDistance = combinedRadius + tolerance;
            if (distanceSquared > allowedDistance * allowedDistance)
                return null;
            const distance = Math.sqrt(Math.max(0, distanceSquared));
            const normal = distance > COLLISION_EPSILON
                ? PhysicsVector3.divide(offset, distance)
                : shape.axisZ;
            const bodyPoint = PhysicsVector3.subtract(shape.center, PhysicsVector3.multiply(normal, shape.radius));
            const staticPoint = PhysicsVector3.add(sphere.center, PhysicsVector3.multiply(normal, sphere.radius));
            return {
                contact: new PhysicsContact(PhysicsContactKind.staticSphere, body.id, 0n, PhysicsVector3.multiply(PhysicsVector3.add(bodyPoint, staticPoint), 0.5), normal, Math.max(0, combinedRadius - distance), body.config.surfaceId, sphere.surfaceId),
            };
        }
        const relative = PhysicsVector3.subtract(sphere.center, shape.center);
        const localX = PhysicsVector3.dot(relative, shape.axisX);
        const localY = PhysicsVector3.dot(relative, shape.axisY);
        const localZ = PhysicsVector3.dot(relative, shape.axisZ);
        const clampedX = clamp(localX, -shape.halfExtents.x, shape.halfExtents.x);
        const clampedY = clamp(localY, -shape.halfExtents.y, shape.halfExtents.y);
        const clampedZ = clamp(localZ, -shape.halfExtents.z, shape.halfExtents.z);
        let closest = PhysicsVector3.add(shape.center, PhysicsVector3.add(PhysicsVector3.multiply(shape.axisX, clampedX), PhysicsVector3.add(PhysicsVector3.multiply(shape.axisY, clampedY), PhysicsVector3.multiply(shape.axisZ, clampedZ))));
        const offset = PhysicsVector3.subtract(closest, sphere.center);
        const distanceSquared = offset.lengthSquared();
        const allowedDistance = sphere.radius + tolerance;
        if (distanceSquared > allowedDistance * allowedDistance)
            return null;
        let normal;
        let penetration;
        const distance = Math.sqrt(Math.max(0, distanceSquared));
        if (distance > COLLISION_EPSILON) {
            normal = PhysicsVector3.divide(offset, distance);
            penetration = Math.max(0, sphere.radius - distance);
        }
        else {
            const xDepth = shape.halfExtents.x - Math.abs(localX);
            const yDepth = shape.halfExtents.y - Math.abs(localY);
            const zDepth = shape.halfExtents.z - Math.abs(localZ);
            if (xDepth <= yDepth && xDepth <= zDepth) {
                const sign = localX >= 0 ? 1 : -1;
                normal = PhysicsVector3.multiply(shape.axisX, sign);
                closest = PhysicsVector3.add(shape.center, PhysicsVector3.add(PhysicsVector3.multiply(shape.axisX, shape.halfExtents.x * sign), PhysicsVector3.add(PhysicsVector3.multiply(shape.axisY, localY), PhysicsVector3.multiply(shape.axisZ, localZ))));
                penetration = sphere.radius + xDepth;
            }
            else if (yDepth <= zDepth) {
                const sign = localY >= 0 ? 1 : -1;
                normal = PhysicsVector3.multiply(shape.axisY, sign);
                closest = PhysicsVector3.add(shape.center, PhysicsVector3.add(PhysicsVector3.multiply(shape.axisX, localX), PhysicsVector3.add(PhysicsVector3.multiply(shape.axisY, shape.halfExtents.y * sign), PhysicsVector3.multiply(shape.axisZ, localZ))));
                penetration = sphere.radius + yDepth;
            }
            else {
                const sign = localZ >= 0 ? 1 : -1;
                normal = PhysicsVector3.multiply(shape.axisZ, sign);
                closest = PhysicsVector3.add(shape.center, PhysicsVector3.add(PhysicsVector3.multiply(shape.axisX, localX), PhysicsVector3.add(PhysicsVector3.multiply(shape.axisY, localY), PhysicsVector3.multiply(shape.axisZ, shape.halfExtents.z * sign))));
                penetration = sphere.radius + zDepth;
            }
        }
        const staticPoint = PhysicsVector3.add(sphere.center, PhysicsVector3.multiply(normal, sphere.radius));
        return {
            contact: new PhysicsContact(PhysicsContactKind.staticSphere, body.id, 0n, PhysicsVector3.multiply(PhysicsVector3.add(closest, staticPoint), 0.5), normal, Math.max(0, penetration), body.config.surfaceId, sphere.surfaceId),
        };
    }
    static tryBodies(first, second, tolerance = 0) {
        if (!PhysicsCollisionMath.getBodyBounds(first).intersects(PhysicsCollisionMath.getBodyBounds(second), tolerance))
            return null;
        const firstShape = createBodyShape(first), secondShape = createBodyShape(second);
        if (firstShape.kind === PhysicsCollisionShapeKind.ellipsoid ||
            secondShape.kind === PhysicsCollisionShapeKind.ellipsoid) {
            return trySupportShapePair(first, firstShape, second, secondShape, tolerance);
        }
        if (firstShape.kind === PhysicsCollisionShapeKind.sphere) {
            return secondShape.kind === PhysicsCollisionShapeKind.sphere ?
                trySphereSphere(first, firstShape, second, secondShape, tolerance) :
                trySphereBox(first, firstShape, second, secondShape, tolerance);
        }
        if (secondShape.kind === PhysicsCollisionShapeKind.sphere) {
            const reversed = trySphereBox(second, secondShape, first, firstShape, tolerance);
            if (reversed === null)
                return null;
            const contact = reversed.contact;
            return { contact: new PhysicsContact(PhysicsContactKind.dynamicBody, first.id, second.id, contact.point, PhysicsVector3.negate(contact.normal), contact.penetrationDepth, first.config.surfaceId, second.config.surfaceId) };
        }
        return tryBoxBox(first, firstShape, second, secondShape, tolerance);
    }
    static tryRayBody(body, origin, direction, maximumDistance) {
        const shape = createBodyShape(body);
        const normalizedDirection = PhysicsVector3.normalize(direction);
        if (shape.kind === PhysicsCollisionShapeKind.ellipsoid) {
            return rayEllipsoid(shape, origin, normalizedDirection, maximumDistance);
        }
        if (shape.kind === PhysicsCollisionShapeKind.sphere) {
            return raySphere(origin, normalizedDirection, maximumDistance, shape.center, shape.radius);
        }
        let nearest = 0;
        let farthest = maximumDistance;
        let nearestNormal = PhysicsVector3.zero;
        const relative = PhysicsVector3.subtract(origin, shape.center);
        const axes = [shape.axisX, shape.axisY, shape.axisZ];
        const extents = [shape.halfExtents.x, shape.halfExtents.y, shape.halfExtents.z];
        for (let index = 0; index < 3; index += 1) {
            const axis = axes[index];
            const extent = extents[index];
            if (axis === undefined || extent === undefined)
                throw new RangeError("Box axis is invalid.");
            const clipped = clipRayBoxAxis(relative, normalizedDirection, axis, extent, nearest, farthest, nearestNormal);
            if (clipped === null)
                return null;
            nearest = clipped.nearest;
            farthest = clipped.farthest;
            nearestNormal = clipped.normal;
        }
        if (nearest > maximumDistance)
            return null;
        const distance = Math.max(0, nearest);
        const point = PhysicsVector3.add(origin, PhysicsVector3.multiply(normalizedDirection, distance));
        if (nearestNormal.lengthSquared() <= COLLISION_EPSILON) {
            nearestNormal = PhysicsVector3.negate(normalizedDirection);
        }
        return { point, normal: nearestNormal, distance };
    }
}
function createBodyShape(body, transform = body.state.transform) {
    if (body.config.shapeKind === PhysicsCollisionShapeKind.triangleMesh) {
        throw new Error("Dynamic triangle-mesh bodies are not supported. Use StaticTriangleCollisionWorld.");
    }
    const basis = transform.basis;
    return {
        kind: body.config.shapeKind,
        center: transform.transformPoint(body.config.colliderCenter),
        axisX: normalizeOrFallback(basis.right, PhysicsVector3.unitX),
        axisY: normalizeOrFallback(basis.forward, PhysicsVector3.unitY),
        axisZ: normalizeOrFallback(basis.up, PhysicsVector3.unitZ),
        halfExtents: body.config.colliderHalfExtents,
        radius: body.config.colliderRadius,
        radii: body.config.colliderRadii,
    };
}
function toUnitEllipsoidSpace(shape, point) {
    const relative = PhysicsVector3.subtract(point, shape.center);
    return new PhysicsVector3(PhysicsVector3.dot(relative, shape.axisX) / shape.radii.x, PhysicsVector3.dot(relative, shape.axisY) / shape.radii.y, PhysicsVector3.dot(relative, shape.axisZ) / shape.radii.z);
}
function fromUnitEllipsoidSpace(shape, point) {
    return PhysicsVector3.add(PhysicsVector3.add(PhysicsVector3.add(shape.center, PhysicsVector3.multiply(shape.axisX, Math.fround(point.x * shape.radii.x))), PhysicsVector3.multiply(shape.axisY, Math.fround(point.y * shape.radii.y))), PhysicsVector3.multiply(shape.axisZ, Math.fround(point.z * shape.radii.z)));
}
function ellipsoidGradient(shape, point) {
    return PhysicsVector3.add(PhysicsVector3.add(PhysicsVector3.multiply(shape.axisX, Math.fround(point.x / shape.radii.x)), PhysicsVector3.multiply(shape.axisY, Math.fround(point.y / shape.radii.y))), PhysicsVector3.multiply(shape.axisZ, Math.fround(point.z / shape.radii.z)));
}
function shapeSupportRadius(shape, direction) {
    if (shape.kind === PhysicsCollisionShapeKind.sphere)
        return shape.radius;
    if (shape.kind === PhysicsCollisionShapeKind.box)
        return projectRadius(shape, direction);
    const x = Math.fround(PhysicsVector3.dot(shape.axisX, direction) * shape.radii.x);
    const y = Math.fround(PhysicsVector3.dot(shape.axisY, direction) * shape.radii.y);
    const z = Math.fround(PhysicsVector3.dot(shape.axisZ, direction) * shape.radii.z);
    return Math.fround(Math.sqrt(Math.fround(Math.fround(Math.fround(x * x) +
        Math.fround(y * y)) + Math.fround(z * z))));
}
function tryEllipsoidTriangle(body, shape, triangle, tolerance) {
    const closestLocal = closestPointOnTriangle(PhysicsVector3.zero, toUnitEllipsoidSpace(shape, triangle.a), toUnitEllipsoidSpace(shape, triangle.b), toUnitEllipsoidSpace(shape, triangle.c));
    const distanceSquared = closestLocal.lengthSquared();
    const minimumRadius = Math.min(shape.radii.x, Math.min(shape.radii.y, shape.radii.z));
    const normalizedTolerance = Math.fround(tolerance / minimumRadius);
    const allowed = Math.fround(1 + normalizedTolerance);
    if (distanceSquared > Math.fround(allowed * allowed))
        return null;
    const closest = fromUnitEllipsoidSpace(shape, closestLocal);
    let normal;
    if (distanceSquared > COLLISION_EPSILON) {
        normal = PhysicsVector3.negate(PhysicsVector3.normalize(ellipsoidGradient(shape, closestLocal)));
        if (PhysicsVector3.dot(normal, PhysicsVector3.subtract(shape.center, closest)) < 0) {
            normal = PhysicsVector3.negate(normal);
        }
    }
    else {
        normal = PhysicsVector3.normalize(PhysicsVector3.cross(PhysicsVector3.subtract(triangle.b, triangle.a), PhysicsVector3.subtract(triangle.c, triangle.a)));
        const center = PhysicsVector3.divide(PhysicsVector3.add(PhysicsVector3.add(triangle.a, triangle.b), triangle.c), 3);
        if (PhysicsVector3.dot(normal, PhysicsVector3.subtract(shape.center, center)) < 0) {
            normal = PhysicsVector3.negate(normal);
        }
    }
    const radius = shapeSupportRadius(shape, normal);
    const distance = PhysicsVector3.dot(PhysicsVector3.subtract(shape.center, closest), normal);
    return { contact: new PhysicsContact(PhysicsContactKind.staticTriangle, body.id, 0n, closest, normal, Math.max(0, Math.fround(radius - distance)), body.config.surfaceId, triangle.surfaceId) };
}
function tryDynamicEllipsoidStaticSphere(body, shape, sphere, tolerance) {
    const offset = PhysicsVector3.subtract(shape.center, sphere.center);
    const squared = offset.lengthSquared();
    const normal = squared > COLLISION_EPSILON
        ? PhysicsVector3.divide(offset, Math.fround(Math.sqrt(squared))) : shape.axisZ;
    const radius = shapeSupportRadius(shape, normal);
    const combined = Math.fround(radius + sphere.radius);
    const allowed = Math.fround(combined + tolerance);
    if (squared > Math.fround(allowed * allowed))
        return null;
    const distance = Math.fround(Math.sqrt(Math.max(0, squared)));
    const firstPoint = PhysicsVector3.subtract(shape.center, PhysicsVector3.multiply(normal, radius));
    const secondPoint = PhysicsVector3.add(sphere.center, PhysicsVector3.multiply(normal, sphere.radius));
    return { contact: new PhysicsContact(PhysicsContactKind.staticSphere, body.id, 0n, PhysicsVector3.multiply(PhysicsVector3.add(firstPoint, secondPoint), 0.5), normal, Math.max(0, Math.fround(combined - distance)), body.config.surfaceId, sphere.surfaceId) };
}
function trySupportShapePair(first, firstShape, second, secondShape, tolerance) {
    const offset = PhysicsVector3.subtract(firstShape.center, secondShape.center);
    const squared = offset.lengthSquared();
    const normal = squared > COLLISION_EPSILON
        ? PhysicsVector3.divide(offset, Math.fround(Math.sqrt(squared))) : firstShape.axisZ;
    const firstRadius = shapeSupportRadius(firstShape, normal);
    const secondRadius = shapeSupportRadius(secondShape, normal);
    const combined = Math.fround(firstRadius + secondRadius);
    const allowed = Math.fround(combined + tolerance);
    if (squared > Math.fround(allowed * allowed))
        return null;
    const distance = Math.fround(Math.sqrt(Math.max(0, squared)));
    const firstPoint = PhysicsVector3.subtract(firstShape.center, PhysicsVector3.multiply(normal, firstRadius));
    const secondPoint = PhysicsVector3.add(secondShape.center, PhysicsVector3.multiply(normal, secondRadius));
    return createDynamicContact(first, second, PhysicsVector3.multiply(PhysicsVector3.add(firstPoint, secondPoint), 0.5), normal, Math.max(0, Math.fround(combined - distance)));
}
function rayEllipsoid(shape, origin, direction, maximumDistance) {
    const localOrigin = toUnitEllipsoidSpace(shape, origin);
    const localDirection = new PhysicsVector3(PhysicsVector3.dot(direction, shape.axisX) / shape.radii.x, PhysicsVector3.dot(direction, shape.axisY) / shape.radii.y, PhysicsVector3.dot(direction, shape.axisZ) / shape.radii.z);
    const a = localDirection.lengthSquared();
    const b = Math.fround(2 * PhysicsVector3.dot(localOrigin, localDirection));
    const c = Math.fround(localOrigin.lengthSquared() - 1);
    const discriminant = Math.fround(Math.fround(b * b) - Math.fround(Math.fround(4 * a) * c));
    if (a <= COLLISION_EPSILON || discriminant < 0)
        return null;
    const root = Math.fround(Math.sqrt(discriminant));
    const inverseTwoA = Math.fround(0.5 / a);
    const near = Math.fround(Math.fround(-b - root) * inverseTwoA);
    const far = Math.fround(Math.fround(-b + root) * inverseTwoA);
    const distance = near >= 0 ? near : far;
    if (distance < 0 || distance > maximumDistance)
        return null;
    const point = PhysicsVector3.add(origin, PhysicsVector3.multiply(direction, distance));
    const localPoint = PhysicsVector3.add(localOrigin, PhysicsVector3.multiply(localDirection, distance));
    let normal = PhysicsVector3.normalize(ellipsoidGradient(shape, localPoint));
    if (normal.lengthSquared() <= COLLISION_EPSILON)
        normal = PhysicsVector3.negate(direction);
    return { point, normal, distance };
}
function tryBoxTriangle(body, box, triangle, tolerance) {
    const edge0 = PhysicsVector3.subtract(triangle.b, triangle.a);
    const edge1 = PhysicsVector3.subtract(triangle.c, triangle.b);
    const edge2 = PhysicsVector3.subtract(triangle.a, triangle.c);
    const triangleNormal = PhysicsVector3.cross(edge0, PhysicsVector3.subtract(triangle.c, triangle.a));
    const state = { overlap: PHYSICS_NUMERIC_CONTRACT.floatMaximum, axis: PhysicsVector3.zero };
    if (!testBoxTriangleAxis(triangleNormal, box, triangle, tolerance, state) ||
        !testBoxTriangleAxis(box.axisX, box, triangle, tolerance, state) ||
        !testBoxTriangleAxis(box.axisY, box, triangle, tolerance, state) ||
        !testBoxTriangleAxis(box.axisZ, box, triangle, tolerance, state) ||
        !testBoxTriangleEdgeAxes(edge0, box, triangle, tolerance, state) ||
        !testBoxTriangleEdgeAxes(edge1, box, triangle, tolerance, state) ||
        !testBoxTriangleEdgeAxes(edge2, box, triangle, tolerance, state))
        return null;
    const triangleCenter = PhysicsVector3.divide(PhysicsVector3.add(triangle.a, PhysicsVector3.add(triangle.b, triangle.c)), 3);
    const faceNormal = orientNormal(PhysicsVector3.normalize(triangleNormal), PhysicsVector3.subtract(box.center, triangleCenter));
    const faceBoxPoint = supportPoint(box, PhysicsVector3.negate(faceNormal));
    const faceTrianglePoint = closestPointOnTriangle(faceBoxPoint, triangle.a, triangle.b, triangle.c);
    const faceOffset = PhysicsVector3.subtract(faceBoxPoint, faceTrianglePoint);
    const faceDistance = PhysicsVector3.dot(faceOffset, faceNormal);
    const tangentOffset = PhysicsVector3.subtract(faceOffset, PhysicsVector3.multiply(faceNormal, faceDistance));
    if (tangentOffset.lengthSquared() <= 0.000001) {
        return { contact: new PhysicsContact(PhysicsContactKind.staticTriangle, body.id, 0n, faceTrianglePoint, faceNormal, Math.max(0, -faceDistance), body.config.surfaceId, triangle.surfaceId) };
    }
    const normal = orientNormal(state.axis, PhysicsVector3.subtract(box.center, triangleCenter));
    const boxPoint = supportPoint(box, PhysicsVector3.negate(normal));
    const trianglePoint = closestPointOnTriangle(boxPoint, triangle.a, triangle.b, triangle.c);
    return { contact: new PhysicsContact(PhysicsContactKind.staticTriangle, body.id, 0n, PhysicsVector3.multiply(PhysicsVector3.add(boxPoint, trianglePoint), 0.5), normal, Math.max(0, state.overlap), body.config.surfaceId, triangle.surfaceId) };
}
function testBoxTriangleEdgeAxes(edge, box, triangle, tolerance, state) {
    return testBoxTriangleAxis(PhysicsVector3.cross(box.axisX, edge), box, triangle, tolerance, state) &&
        testBoxTriangleAxis(PhysicsVector3.cross(box.axisY, edge), box, triangle, tolerance, state) &&
        testBoxTriangleAxis(PhysicsVector3.cross(box.axisZ, edge), box, triangle, tolerance, state);
}
function testBoxTriangleAxis(axis, box, triangle, tolerance, state) {
    const lengthSquared = axis.lengthSquared();
    if (lengthSquared <= COLLISION_EPSILON)
        return true;
    const normalized = PhysicsVector3.divide(axis, Math.sqrt(lengthSquared));
    const centerProjection = PhysicsVector3.dot(box.center, normalized);
    const boxRadius = projectRadius(box, normalized);
    const a = PhysicsVector3.dot(triangle.a, normalized), b = PhysicsVector3.dot(triangle.b, normalized);
    const c = PhysicsVector3.dot(triangle.c, normalized);
    const minimum = Math.min(a, b, c), maximum = Math.max(a, b, c), span = maximum - minimum;
    const overlap = span <= COLLISION_EPSILON ?
        boxRadius - Math.abs(centerProjection - minimum) :
        Math.min(centerProjection + boxRadius, maximum) - Math.max(centerProjection - boxRadius, minimum);
    if (overlap < -tolerance)
        return false;
    if (overlap < state.overlap) {
        state.overlap = Math.max(0, overlap);
        state.axis = normalized;
    }
    return true;
}
function trySphereSphere(first, firstShape, second, secondShape, tolerance) {
    const offset = PhysicsVector3.subtract(firstShape.center, secondShape.center);
    const distanceSquared = offset.lengthSquared(), radii = firstShape.radius + secondShape.radius;
    if (distanceSquared > (radii + tolerance) * (radii + tolerance))
        return null;
    const distance = Math.sqrt(Math.max(0, distanceSquared));
    const normal = distance > COLLISION_EPSILON ? PhysicsVector3.divide(offset, distance) : PhysicsVector3.unitY;
    const firstPoint = PhysicsVector3.subtract(firstShape.center, PhysicsVector3.multiply(normal, firstShape.radius));
    const secondPoint = PhysicsVector3.add(secondShape.center, PhysicsVector3.multiply(normal, secondShape.radius));
    return createDynamicContact(first, second, PhysicsVector3.multiply(PhysicsVector3.add(firstPoint, secondPoint), 0.5), normal, Math.max(0, radii - distance));
}
function trySphereBox(sphereBody, sphere, boxBody, box, tolerance) {
    const relative = PhysicsVector3.subtract(sphere.center, box.center);
    const localX = PhysicsVector3.dot(relative, box.axisX), localY = PhysicsVector3.dot(relative, box.axisY);
    const localZ = PhysicsVector3.dot(relative, box.axisZ);
    const x = clamp(localX, -box.halfExtents.x, box.halfExtents.x);
    const y = clamp(localY, -box.halfExtents.y, box.halfExtents.y);
    const z = clamp(localZ, -box.halfExtents.z, box.halfExtents.z);
    let closest = PhysicsVector3.add(box.center, PhysicsVector3.add(PhysicsVector3.multiply(box.axisX, x), PhysicsVector3.add(PhysicsVector3.multiply(box.axisY, y), PhysicsVector3.multiply(box.axisZ, z))));
    const offset = PhysicsVector3.subtract(sphere.center, closest);
    const distanceSquared = offset.lengthSquared();
    if (distanceSquared > (sphere.radius + tolerance) * (sphere.radius + tolerance))
        return null;
    let normal, penetration;
    if (distanceSquared > COLLISION_EPSILON) {
        const distance = Math.sqrt(distanceSquared);
        normal = PhysicsVector3.divide(offset, distance);
        penetration = Math.max(0, sphere.radius - distance);
    }
    else {
        const xDepth = box.halfExtents.x - Math.abs(localX);
        const yDepth = box.halfExtents.y - Math.abs(localY);
        const zDepth = box.halfExtents.z - Math.abs(localZ);
        if (xDepth <= yDepth && xDepth <= zDepth) {
            const sign = localX >= 0 ? 1 : -1;
            normal = PhysicsVector3.multiply(box.axisX, sign);
            closest = PhysicsVector3.add(box.center, PhysicsVector3.add(PhysicsVector3.multiply(box.axisX, box.halfExtents.x * sign), PhysicsVector3.add(PhysicsVector3.multiply(box.axisY, localY), PhysicsVector3.multiply(box.axisZ, localZ))));
            penetration = sphere.radius + xDepth;
        }
        else if (yDepth <= zDepth) {
            const sign = localY >= 0 ? 1 : -1;
            normal = PhysicsVector3.multiply(box.axisY, sign);
            closest = PhysicsVector3.add(box.center, PhysicsVector3.add(PhysicsVector3.multiply(box.axisX, localX), PhysicsVector3.add(PhysicsVector3.multiply(box.axisY, box.halfExtents.y * sign), PhysicsVector3.multiply(box.axisZ, localZ))));
            penetration = sphere.radius + yDepth;
        }
        else {
            const sign = localZ >= 0 ? 1 : -1;
            normal = PhysicsVector3.multiply(box.axisZ, sign);
            closest = PhysicsVector3.add(box.center, PhysicsVector3.add(PhysicsVector3.multiply(box.axisX, localX), PhysicsVector3.add(PhysicsVector3.multiply(box.axisY, localY), PhysicsVector3.multiply(box.axisZ, box.halfExtents.z * sign))));
            penetration = sphere.radius + zDepth;
        }
    }
    return createDynamicContact(sphereBody, boxBody, closest, normal, penetration);
}
function tryBoxBox(first, firstBox, second, secondBox, tolerance) {
    const offset = PhysicsVector3.subtract(firstBox.center, secondBox.center);
    const state = { overlap: PHYSICS_NUMERIC_CONTRACT.floatMaximum, axis: PhysicsVector3.zero };
    if (!testBoxBoxAxis(firstBox.axisX, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxAxis(firstBox.axisY, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxAxis(firstBox.axisZ, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxAxis(secondBox.axisX, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxAxis(secondBox.axisY, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxAxis(secondBox.axisZ, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxCrossAxes(firstBox.axisX, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxCrossAxes(firstBox.axisY, firstBox, secondBox, offset, tolerance, state) ||
        !testBoxBoxCrossAxes(firstBox.axisZ, firstBox, secondBox, offset, tolerance, state))
        return null;
    const normal = orientNormal(state.axis, offset);
    const firstPoint = supportPoint(firstBox, PhysicsVector3.negate(normal));
    const secondPoint = supportPoint(secondBox, normal);
    return createDynamicContact(first, second, PhysicsVector3.multiply(PhysicsVector3.add(firstPoint, secondPoint), 0.5), normal, Math.max(0, state.overlap));
}
function testBoxBoxCrossAxes(firstAxis, first, second, offset, tolerance, state) {
    return testBoxBoxAxis(PhysicsVector3.cross(firstAxis, second.axisX), first, second, offset, tolerance, state) &&
        testBoxBoxAxis(PhysicsVector3.cross(firstAxis, second.axisY), first, second, offset, tolerance, state) &&
        testBoxBoxAxis(PhysicsVector3.cross(firstAxis, second.axisZ), first, second, offset, tolerance, state);
}
function testBoxBoxAxis(axis, first, second, offset, tolerance, state) {
    const lengthSquared = axis.lengthSquared();
    if (lengthSquared <= COLLISION_EPSILON)
        return true;
    const normalized = PhysicsVector3.divide(axis, Math.sqrt(lengthSquared));
    const overlap = projectRadius(first, normalized) + projectRadius(second, normalized) -
        Math.abs(PhysicsVector3.dot(offset, normalized));
    if (overlap < -tolerance)
        return false;
    if (overlap < state.overlap) {
        state.overlap = Math.max(0, overlap);
        state.axis = normalized;
    }
    return true;
}
function projectRadius(box, axis) {
    const f = Math.fround;
    return f(f(f(Math.abs(PhysicsVector3.dot(box.axisX, axis)) * box.halfExtents.x) +
        f(Math.abs(PhysicsVector3.dot(box.axisY, axis)) * box.halfExtents.y)) +
        f(Math.abs(PhysicsVector3.dot(box.axisZ, axis)) * box.halfExtents.z));
}
function supportPoint(box, direction) {
    let point = PhysicsVector3.add(box.center, PhysicsVector3.multiply(box.axisX, supportDistance(PhysicsVector3.dot(box.axisX, direction), box.halfExtents.x)));
    point = PhysicsVector3.add(point, PhysicsVector3.multiply(box.axisY, supportDistance(PhysicsVector3.dot(box.axisY, direction), box.halfExtents.y)));
    return PhysicsVector3.add(point, PhysicsVector3.multiply(box.axisZ, supportDistance(PhysicsVector3.dot(box.axisZ, direction), box.halfExtents.z)));
}
function supportDistance(projection, extent) {
    if (projection > SUPPORT_PROJECTION_EPSILON)
        return extent;
    if (projection < -SUPPORT_PROJECTION_EPSILON)
        return -extent;
    return 0;
}
function createDynamicContact(first, second, point, normal, penetration) {
    return { contact: new PhysicsContact(PhysicsContactKind.dynamicBody, first.id, second.id, point, normal, Math.max(0, penetration), first.config.surfaceId, second.config.surfaceId) };
}
function normalizeOrFallback(value, fallback) {
    return value.lengthSquared() > COLLISION_EPSILON ? PhysicsVector3.normalize(value) : fallback;
}
function clamp(value, minimum, maximum) {
    return value < minimum ? minimum : value > maximum ? maximum : value;
}
export function closestPointOnTriangle(point, a, b, c) {
    const f = Math.fround;
    const ab = PhysicsVector3.subtract(b, a);
    const ac = PhysicsVector3.subtract(c, a);
    const ap = PhysicsVector3.subtract(point, a);
    const d1 = PhysicsVector3.dot(ab, ap);
    const d2 = PhysicsVector3.dot(ac, ap);
    if (d1 <= 0 && d2 <= 0)
        return a;
    const bp = PhysicsVector3.subtract(point, b);
    const d3 = PhysicsVector3.dot(ab, bp);
    const d4 = PhysicsVector3.dot(ac, bp);
    if (d3 >= 0 && d4 <= d3)
        return b;
    const vc = f(f(d1 * d4) - f(d3 * d2));
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        return PhysicsVector3.add(a, PhysicsVector3.multiply(ab, f(d1 / f(d1 - d3))));
    }
    const cp = PhysicsVector3.subtract(point, c);
    const d5 = PhysicsVector3.dot(ab, cp);
    const d6 = PhysicsVector3.dot(ac, cp);
    if (d6 >= 0 && d5 <= d6)
        return c;
    const vb = f(f(d5 * d2) - f(d1 * d6));
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        return PhysicsVector3.add(a, PhysicsVector3.multiply(ac, f(d2 / f(d2 - d6))));
    }
    const va = f(f(d3 * d6) - f(d5 * d4));
    if (va <= 0 && f(d4 - d3) >= 0 && f(d5 - d6) >= 0) {
        return PhysicsVector3.add(b, PhysicsVector3.multiply(PhysicsVector3.subtract(c, b), f(f(d4 - d3) / f(f(d4 - d3) + f(d5 - d6)))));
    }
    const denominator = f(1 / f(f(va + vb) + vc));
    return PhysicsVector3.add(PhysicsVector3.add(a, PhysicsVector3.multiply(ab, f(vb * denominator))), PhysicsVector3.multiply(ac, f(vc * denominator)));
}
function orientNormal(normal, offset) {
    return PhysicsVector3.dot(normal, offset) >= 0 ? normal : PhysicsVector3.negate(normal);
}
function raySphere(origin, direction, maximumDistance, center, radius) {
    const offset = PhysicsVector3.subtract(origin, center);
    const projected = PhysicsVector3.dot(offset, direction);
    const offsetSquared = offset.lengthSquared() - radius * radius;
    if (offsetSquared > 0 && projected > 0)
        return null;
    const discriminant = projected * projected - offsetSquared;
    if (discriminant < 0)
        return null;
    let distance = -projected - Math.sqrt(discriminant);
    if (distance < 0)
        distance = 0;
    if (distance > maximumDistance)
        return null;
    const point = PhysicsVector3.add(origin, PhysicsVector3.multiply(direction, distance));
    let normal = PhysicsVector3.normalize(PhysicsVector3.subtract(point, center));
    if (normal.lengthSquared() <= COLLISION_EPSILON)
        normal = PhysicsVector3.negate(direction);
    return { point, normal, distance };
}
function clipRayBoxAxis(relativeOrigin, direction, axis, extent, nearest, farthest, nearestNormal) {
    const originProjection = PhysicsVector3.dot(relativeOrigin, axis);
    const directionProjection = PhysicsVector3.dot(direction, axis);
    if (Math.abs(directionProjection) <= COLLISION_EPSILON) {
        return originProjection >= -extent && originProjection <= extent
            ? { nearest, farthest, normal: nearestNormal }
            : null;
    }
    let first = (-extent - originProjection) / directionProjection;
    let second = (extent - originProjection) / directionProjection;
    let firstNormal = PhysicsVector3.negate(axis);
    let secondNormal = axis;
    if (first > second) {
        const temporary = first;
        first = second;
        second = temporary;
        const normalTemporary = firstNormal;
        firstNormal = secondNormal;
        secondNormal = normalTemporary;
    }
    if (first > nearest) {
        nearest = first;
        nearestNormal = firstNormal;
    }
    farthest = Math.min(farthest, second);
    return nearest <= farthest && farthest >= 0
        ? { nearest, farthest, normal: nearestNormal }
        : null;
}
