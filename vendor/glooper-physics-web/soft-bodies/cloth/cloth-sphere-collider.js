import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
export class ClothSphereCollider {
    center;
    radius;
    constructor(center, radius) {
        this.center = center;
        this.radius = radius;
        if (!center.isFinite)
            throw new RangeError("center must be finite.");
        PhysicsValidation.requirePositive(radius, "radius");
    }
}
