import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
export class PhysicsWaterSample {
    normal;
    velocity;
    height;
    constructor(height, normal, velocity) {
        this.normal = normal;
        this.velocity = velocity;
        this.height = Math.fround(height);
    }
}
export class BoundedFlatWaterSurface {
    center;
    halfWidth;
    halfLength;
    constructor(center, width, length) {
        this.center = center;
        if (!center.isFinite)
            throw new RangeError("Water center must be finite.");
        PhysicsValidation.requirePositive(width, "width");
        PhysicsValidation.requirePositive(length, "length");
        this.halfWidth = Math.fround(width * 0.5);
        this.halfLength = Math.fround(length * 0.5);
    }
    trySample(position) {
        if (!position.isFinite || Math.abs(Math.fround(position.x - this.center.x)) > this.halfWidth ||
            Math.abs(Math.fround(position.z - this.center.z)) > this.halfLength)
            return null;
        return new PhysicsWaterSample(this.center.y, PhysicsVector3.unitY, PhysicsVector3.zero);
    }
}
