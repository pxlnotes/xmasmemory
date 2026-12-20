import { PhysicsValidation } from "../core/physics-validation.js";
export class RigidBodyJointMotorConfig {
    strength = 35;
    damping = 11;
    maximumTorque = 250;
    validate() {
        PhysicsValidation.requireNonNegative(this.strength, "strength");
        PhysicsValidation.requireNonNegative(this.damping, "damping");
        PhysicsValidation.requirePositive(this.maximumTorque, "maximumTorque");
    }
}
