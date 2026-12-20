import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
const TRIANGLE_AREA_EPSILON = 0.0000001;
export var PhysicsCollisionShapeKind;
(function (PhysicsCollisionShapeKind) {
    PhysicsCollisionShapeKind[PhysicsCollisionShapeKind["box"] = 0] = "box";
    PhysicsCollisionShapeKind[PhysicsCollisionShapeKind["sphere"] = 1] = "sphere";
    PhysicsCollisionShapeKind[PhysicsCollisionShapeKind["triangleMesh"] = 2] = "triangleMesh";
    PhysicsCollisionShapeKind[PhysicsCollisionShapeKind["ellipsoid"] = 3] = "ellipsoid";
})(PhysicsCollisionShapeKind || (PhysicsCollisionShapeKind = {}));
export class PhysicsSphereConfig {
    center;
    radius;
    surfaceId;
    pieceId;
    constructor(center, radius, surfaceId = 0, pieceId = 0) {
        this.center = center;
        this.radius = Math.fround(radius);
        this.surfaceId = surfaceId;
        this.pieceId = pieceId;
    }
    validate() {
        if (!this.center.isFinite)
            throw new RangeError("center must be finite.");
        PhysicsValidation.requirePositive(this.radius, "radius");
        requireNonNegativeInteger(this.surfaceId, "surfaceId");
        requireNonNegativeInteger(this.pieceId, "pieceId");
    }
}
export class PhysicsBoxConfig {
    center;
    halfExtents;
    surfaceId;
    pieceId;
    constructor(center, halfExtents, surfaceId = 0, pieceId = 0) {
        this.center = center;
        this.halfExtents = halfExtents;
        this.surfaceId = surfaceId;
        this.pieceId = pieceId;
    }
    validate() {
        if (!this.center.isFinite || !this.halfExtents.isFinite ||
            this.halfExtents.x <= 0 || this.halfExtents.y <= 0 || this.halfExtents.z <= 0) {
            throw new RangeError("Box center and half extents are invalid.");
        }
        requireNonNegativeInteger(this.surfaceId, "surfaceId");
        requireNonNegativeInteger(this.pieceId, "pieceId");
    }
}
export class PhysicsTriangleConfig {
    a;
    b;
    c;
    normal;
    surfaceId;
    pieceId;
    constructor(a, b, c, surfaceId = 0, pieceId = 0, normal = PhysicsVector3.zero) {
        this.a = a;
        this.b = b;
        this.c = c;
        this.surfaceId = surfaceId;
        this.pieceId = pieceId;
        const calculated = PhysicsVector3.cross(PhysicsVector3.subtract(b, a), PhysicsVector3.subtract(c, a));
        const selected = normal.isFinite && normal.lengthSquared() > TRIANGLE_AREA_EPSILON
            ? normal
            : calculated;
        this.normal = selected.isFinite && selected.lengthSquared() > TRIANGLE_AREA_EPSILON
            ? PhysicsVector3.normalize(selected)
            : PhysicsVector3.zero;
    }
    validate() {
        if (!this.a.isFinite || !this.b.isFinite || !this.c.isFinite) {
            throw new RangeError("Triangle vertices must be finite.");
        }
        const area = PhysicsVector3.cross(PhysicsVector3.subtract(this.b, this.a), PhysicsVector3.subtract(this.c, this.a)).lengthSquared();
        if (area <= TRIANGLE_AREA_EPSILON || this.normal.lengthSquared() <= TRIANGLE_AREA_EPSILON) {
            throw new RangeError("Collision triangle must have a non-zero area.");
        }
        requireNonNegativeInteger(this.surfaceId, "surfaceId");
        requireNonNegativeInteger(this.pieceId, "pieceId");
    }
}
function requireNonNegativeInteger(value, parameterName) {
    if (!Number.isInteger(value) || value < 0) {
        throw new RangeError(`${parameterName} must be a non-negative integer.`);
    }
}
