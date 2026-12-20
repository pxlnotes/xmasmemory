import { physicsFloat } from "../core/physics-id.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PHYSICS_NUMERIC_CONTRACT } from "../core/physics-id.js";
const EPSILON = 0.00001;
export class PhysicsSweepHit {
    point;
    normal;
    surfaceId;
    distance;
    depth;
    constructor(point, normal, distance, surfaceId, depth = 0) {
        this.point = point;
        this.normal = normal;
        this.surfaceId = surfaceId;
        this.distance = physicsFloat(distance);
        this.depth = physicsFloat(depth);
    }
}
export class PhysicsSweepMath {
    constructor() { }
    static trySweepSphereAgainstTriangle(origin, direction, maximumDistance, radius, triangle) {
        if (maximumDistance < 0 || radius < 0)
            return null;
        const triangleNormal = normalizeOrFallback(triangle.normal, PhysicsVector3.cross(PhysicsVector3.subtract(triangle.b, triangle.a), PhysicsVector3.subtract(triangle.c, triangle.a)));
        const closestAtStart = closestPointOnTriangle(origin, triangle.a, triangle.b, triangle.c);
        const startOffset = PhysicsVector3.subtract(origin, closestAtStart);
        const startDistanceSquared = startOffset.lengthSquared();
        const radiusSquared = radius * radius;
        if (startDistanceSquared <= radiusSquared + EPSILON) {
            const startDistance = Math.sqrt(Math.max(0, startDistanceSquared));
            const normal = startDistance > EPSILON
                ? PhysicsVector3.divide(startOffset, startDistance)
                : orientAgainstDirection(triangleNormal, direction);
            return new PhysicsSweepHit(closestAtStart, normal, 0, triangle.surfaceId, Math.max(0, radius - startDistance));
        }
        if (maximumDistance <= 0 || direction.lengthSquared() <= EPSILON)
            return null;
        const normalizedDirection = PhysicsVector3.normalize(direction);
        const nearest = {
            distance: maximumDistance + EPSILON,
            normal: PhysicsVector3.zero,
            point: PhysicsVector3.zero,
        };
        const signedDistance = PhysicsVector3.dot(PhysicsVector3.subtract(origin, triangle.a), triangleNormal);
        const normalVelocity = PhysicsVector3.dot(normalizedDirection, triangleNormal);
        if (Math.abs(normalVelocity) > EPSILON) {
            const faceNormal = normalVelocity < 0
                ? triangleNormal
                : PhysicsVector3.negate(triangleNormal);
            const targetDistance = normalVelocity < 0 ? radius : -radius;
            const faceDistance = (targetDistance - signedDistance) / normalVelocity;
            if (faceDistance >= 0 && faceDistance <= maximumDistance) {
                const centerAtHit = PhysicsVector3.add(origin, PhysicsVector3.multiply(normalizedDirection, faceDistance));
                const pointAtHit = PhysicsVector3.subtract(centerAtHit, PhysicsVector3.multiply(faceNormal, radius));
                if (pointInTriangle(pointAtHit, triangle.a, triangle.b, triangle.c) &&
                    faceDistance < nearest.distance) {
                    nearest.distance = faceDistance;
                    nearest.normal = faceNormal;
                    nearest.point = pointAtHit;
                }
            }
        }
        testEdge(triangle.a, triangle.b, origin, normalizedDirection, maximumDistance, radius, nearest);
        testEdge(triangle.b, triangle.c, origin, normalizedDirection, maximumDistance, radius, nearest);
        testEdge(triangle.c, triangle.a, origin, normalizedDirection, maximumDistance, radius, nearest);
        if (nearest.distance > maximumDistance)
            return null;
        return new PhysicsSweepHit(nearest.point, nearest.normal, nearest.distance, triangle.surfaceId);
    }
    static trySweepSphereAgainstSphere(origin, direction, maximumDistance, movingRadius, target) {
        const combinedRadius = movingRadius + target.radius;
        const offset = PhysicsVector3.subtract(origin, target.center);
        const offsetLengthSquared = offset.lengthSquared();
        const combinedRadiusSquared = combinedRadius * combinedRadius;
        let distance;
        let normalizedDirection = direction;
        if (offsetLengthSquared <= combinedRadiusSquared) {
            distance = 0;
        }
        else {
            if (maximumDistance <= 0 || direction.lengthSquared() <= EPSILON)
                return null;
            normalizedDirection = PhysicsVector3.normalize(direction);
            const projected = PhysicsVector3.dot(offset, normalizedDirection);
            if (projected > 0)
                return null;
            const discriminant = projected * projected -
                (offsetLengthSquared - combinedRadiusSquared);
            if (discriminant < 0)
                return null;
            distance = -projected - Math.sqrt(discriminant);
            if (distance < 0)
                distance = 0;
            if (distance > maximumDistance)
                return null;
        }
        const movingCenter = PhysicsVector3.add(origin, PhysicsVector3.multiply(normalizedDirection, distance));
        const normal = normalizeOrFallback(PhysicsVector3.subtract(movingCenter, target.center), PhysicsVector3.negate(normalizedDirection));
        const centerDistance = PhysicsVector3.subtract(movingCenter, target.center).length();
        return new PhysicsSweepHit(PhysicsVector3.add(target.center, PhysicsVector3.multiply(normal, target.radius)), normal, distance, target.surfaceId, Math.max(0, combinedRadius - centerDistance));
    }
}
function testEdge(edgeStart, edgeEnd, origin, direction, maximumDistance, radius, nearest) {
    const hit = tryIntersectRayCapsule(origin, direction, edgeStart, edgeEnd, radius);
    if (hit === null || hit.distance < 0 || hit.distance > maximumDistance ||
        hit.distance >= nearest.distance)
        return;
    nearest.distance = hit.distance;
    nearest.normal = hit.normal;
    nearest.point = PhysicsVector3.subtract(PhysicsVector3.add(origin, PhysicsVector3.multiply(direction, hit.distance)), PhysicsVector3.multiply(hit.normal, radius));
}
function tryIntersectRayCapsule(origin, direction, start, end, radius) {
    const segment = PhysicsVector3.subtract(end, start);
    const segmentLengthSquared = segment.lengthSquared();
    if (segmentLengthSquared <= EPSILON) {
        return tryIntersectRaySphereWithNormal(origin, direction, start, radius);
    }
    const offset = PhysicsVector3.subtract(origin, start);
    const segmentDirection = PhysicsVector3.dot(segment, direction);
    const segmentOffset = PhysicsVector3.dot(segment, offset);
    const directionOffset = PhysicsVector3.dot(direction, offset);
    const offsetSquared = offset.lengthSquared();
    const coefficientA = segmentLengthSquared - segmentDirection * segmentDirection;
    const coefficientB = segmentLengthSquared * directionOffset -
        segmentOffset * segmentDirection;
    const coefficientC = segmentLengthSquared * offsetSquared -
        segmentOffset * segmentOffset - radius * radius * segmentLengthSquared;
    let nearestDistance = PHYSICS_NUMERIC_CONTRACT.floatMaximum;
    let nearestNormal = PhysicsVector3.zero;
    let found = false;
    if (Math.abs(coefficientA) > EPSILON) {
        const discriminant = coefficientB * coefficientB - coefficientA * coefficientC;
        if (discriminant >= 0) {
            const candidate = (-coefficientB - Math.sqrt(discriminant)) / coefficientA;
            const segmentProjection = segmentOffset + candidate * segmentDirection;
            if (candidate >= 0 && segmentProjection >= 0 &&
                segmentProjection <= segmentLengthSquared) {
                const centerAtHit = PhysicsVector3.add(origin, PhysicsVector3.multiply(direction, candidate));
                const segmentPoint = PhysicsVector3.add(start, PhysicsVector3.multiply(segment, segmentProjection / segmentLengthSquared));
                nearestDistance = candidate;
                nearestNormal = normalizeOrFallback(PhysicsVector3.subtract(centerAtHit, segmentPoint), PhysicsVector3.negate(direction));
                found = true;
            }
        }
    }
    const startHit = tryIntersectRaySphereWithNormal(origin, direction, start, radius);
    if (startHit !== null && startHit.distance < nearestDistance) {
        nearestDistance = startHit.distance;
        nearestNormal = startHit.normal;
        found = true;
    }
    const endHit = tryIntersectRaySphereWithNormal(origin, direction, end, radius);
    if (endHit !== null && endHit.distance < nearestDistance) {
        nearestDistance = endHit.distance;
        nearestNormal = endHit.normal;
        found = true;
    }
    return found ? { distance: nearestDistance, normal: nearestNormal } : null;
}
function tryIntersectRaySphereWithNormal(origin, direction, center, radius) {
    const offset = PhysicsVector3.subtract(origin, center);
    const projected = PhysicsVector3.dot(offset, direction);
    const distanceFromSurface = PhysicsVector3.dot(offset, offset) - radius * radius;
    if (distanceFromSurface > 0 && projected > 0)
        return null;
    const discriminant = projected * projected - distanceFromSurface;
    if (discriminant < 0)
        return null;
    let distance = -projected - Math.sqrt(discriminant);
    if (distance < 0)
        distance = 0;
    return {
        distance,
        normal: normalizeOrFallback(PhysicsVector3.subtract(PhysicsVector3.add(origin, PhysicsVector3.multiply(direction, distance)), center), PhysicsVector3.negate(direction)),
    };
}
function closestPointOnTriangle(point, a, b, c) {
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
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        return PhysicsVector3.add(a, PhysicsVector3.multiply(ab, d1 / (d1 - d3)));
    }
    const cp = PhysicsVector3.subtract(point, c);
    const d5 = PhysicsVector3.dot(ab, cp);
    const d6 = PhysicsVector3.dot(ac, cp);
    if (d6 >= 0 && d5 <= d6)
        return c;
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        return PhysicsVector3.add(a, PhysicsVector3.multiply(ac, d2 / (d2 - d6)));
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        return PhysicsVector3.add(b, PhysicsVector3.multiply(PhysicsVector3.subtract(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
    }
    const denominator = 1 / (va + vb + vc);
    return PhysicsVector3.add(a, PhysicsVector3.add(PhysicsVector3.multiply(ab, vb * denominator), PhysicsVector3.multiply(ac, vc * denominator)));
}
function pointInTriangle(point, a, b, c) {
    const v0 = PhysicsVector3.subtract(c, a);
    const v1 = PhysicsVector3.subtract(b, a);
    const v2 = PhysicsVector3.subtract(point, a);
    const dot00 = PhysicsVector3.dot(v0, v0);
    const dot01 = PhysicsVector3.dot(v0, v1);
    const dot02 = PhysicsVector3.dot(v0, v2);
    const dot11 = PhysicsVector3.dot(v1, v1);
    const dot12 = PhysicsVector3.dot(v1, v2);
    const denominator = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denominator) <= EPSILON)
        return false;
    const inverse = 1 / denominator;
    const u = (dot11 * dot02 - dot01 * dot12) * inverse;
    const v = (dot00 * dot12 - dot01 * dot02) * inverse;
    const tolerance = 0.0001;
    return u >= -tolerance && v >= -tolerance && u + v <= 1 + tolerance;
}
function orientAgainstDirection(normal, direction) {
    return PhysicsVector3.dot(normal, direction) > 0
        ? PhysicsVector3.negate(normal)
        : normal;
}
function normalizeOrFallback(value, fallback) {
    if (value.lengthSquared() > EPSILON)
        return PhysicsVector3.normalize(value);
    if (fallback.lengthSquared() > EPSILON)
        return PhysicsVector3.normalize(fallback);
    return PhysicsVector3.unitY;
}
