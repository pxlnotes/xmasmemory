import { PhysicsValidation } from "../core/physics-validation.js";
export class BoatPropulsionConfig {
    engineAccelerationPerReferenceStepSquared = 0;
    steeringLockRadians = 0;
    tractionMultiplier = 0;
    tractionLoss = 0;
    tractionBias = 0;
    thrustLongitudinalMultiplier = 0;
    thrustVerticalMultiplier = 0;
    thrustApplicationHeight = 0;
    planingForce = 0;
    planingLimit = 0;
    planingOffset = 0;
    validate() {
        PhysicsValidation.requireNonNegative(this.engineAccelerationPerReferenceStepSquared, "engineAccelerationPerReferenceStepSquared");
        PhysicsValidation.requireNonNegative(this.steeringLockRadians, "steeringLockRadians");
        PhysicsValidation.requireNonNegative(this.tractionMultiplier, "tractionMultiplier");
        PhysicsValidation.requireNonNegative(this.tractionLoss, "tractionLoss");
        PhysicsValidation.requireNonNegative(this.tractionBias, "tractionBias");
        PhysicsValidation.requireNonNegative(this.planingForce, "planingForce");
        PhysicsValidation.requireNonNegative(this.planingLimit, "planingLimit");
        PhysicsValidation.requireFinite(this.thrustLongitudinalMultiplier, "thrustLongitudinalMultiplier");
        PhysicsValidation.requireFinite(this.thrustVerticalMultiplier, "thrustVerticalMultiplier");
        PhysicsValidation.requireFinite(this.thrustApplicationHeight, "thrustApplicationHeight");
        PhysicsValidation.requireFinite(this.planingOffset, "planingOffset");
    }
}
export class BoatDriveInput {
    accelerate;
    reverse;
    steering;
    constructor(accelerate = 0, reverse = 0, steering = 0) {
        if (Number.isNaN(accelerate) || Number.isNaN(reverse) || Number.isNaN(steering))
            throw new RangeError("Boat input must not contain NaN.");
        this.accelerate = Math.fround(Math.max(0, Math.min(1, accelerate)));
        this.reverse = Math.fround(Math.max(0, Math.min(1, reverse)));
        this.steering = Math.fround(Math.max(-1, Math.min(1, steering)));
    }
}
