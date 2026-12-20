import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
export class ClothWindConfig {
    enabled = false;
    velocity = PhysicsVector3.zero;
    gustStrength = 0;
    gustFrequency = Math.fround(0.75);
    turbulenceStrength = 0;
    maximumAcceleration = 40;
    validate() {
        if (!this.velocity.isFinite)
            throw new RangeError("velocity must be finite.");
        PhysicsValidation.requireUnit(this.gustStrength, "gustStrength");
        PhysicsValidation.requireNonNegative(this.gustFrequency, "gustFrequency");
        PhysicsValidation.requireUnit(this.turbulenceStrength, "turbulenceStrength");
        PhysicsValidation.requirePositive(this.maximumAcceleration, "maximumAcceleration");
    }
    clone() {
        const result = new ClothWindConfig();
        result.enabled = this.enabled;
        result.velocity = this.velocity;
        result.gustStrength = this.gustStrength;
        result.gustFrequency = this.gustFrequency;
        result.turbulenceStrength = this.turbulenceStrength;
        result.maximumAcceleration = this.maximumAcceleration;
        return result;
    }
}
