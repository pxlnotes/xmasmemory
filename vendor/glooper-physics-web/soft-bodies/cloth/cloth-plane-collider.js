import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
export class ClothPlaneCollider {
    distanceFromOrigin;
    normal;
    constructor(normal, distanceFromOrigin) {
        this.distanceFromOrigin = distanceFromOrigin;
        if (!normal.isFinite || normal.lengthSquared() <= 0.0000001) {
            throw new RangeError("normal must be finite and non-zero.");
        }
        PhysicsValidation.requireFinite(distanceFromOrigin, "distanceFromOrigin");
        this.normal = PhysicsVector3.normalize(normal);
    }
    static fromPoint(normal, pointOnPlane) {
        if (!pointOnPlane.isFinite)
            throw new RangeError("pointOnPlane must be finite.");
        const normalized = PhysicsVector3.normalize(normal);
        if (normalized.lengthSquared() <= 0.0000001) {
            throw new RangeError("normal must be finite and non-zero.");
        }
        return new ClothPlaneCollider(normalized, PhysicsVector3.dot(normalized, pointOnPlane));
    }
}
