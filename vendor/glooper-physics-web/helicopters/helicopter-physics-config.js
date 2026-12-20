import { RigidBodyConfig, RigidBodyAxisLocks } from "../rigid-bodies/rigid-body-config.js";
import { PhysicsValidation } from "../core/physics-validation.js";
export class HelicopterPhysicsConfig {
    body = new RigidBodyConfig();
    gravityMetersPerSecondSquared = Math.fround(9.81);
    referenceStepsPerSecond = 50;
    suspensionForce = 0;
    suspensionDamping = 0;
    suspensionFrontRearBias = 0.5;
    suspensionUpperLimitMeters = 0;
    tractionMultiplier = 1;
    brakeDecelerationMetersPerSecondSquared = 0;
    flight = null;
    constructor() { this.body.linearDamping = 0; this.body.angularDamping = 0; this.body.canSleep = false; }
    validate() {
        if (this.body == null)
            throw new TypeError("body is required.");
        this.body.validate();
        this.flight?.validate();
        if (this.body.isKinematic || !this.body.useGravity || !this.body.enableCollision || this.body.axisLocks !== RigidBodyAxisLocks.none)
            throw new Error("Helicopter requires an unlocked dynamic body with gravity and collision.");
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.gravityMetersPerSecondSquared, "gravityMetersPerSecondSquared");
        PhysicsValidation.requireNonNegative(this.suspensionForce, "suspensionForce");
        PhysicsValidation.requireNonNegative(this.suspensionDamping, "suspensionDamping");
        PhysicsValidation.requireUnit(this.suspensionFrontRearBias, "suspensionFrontRearBias");
        PhysicsValidation.requireFinite(this.suspensionUpperLimitMeters, "suspensionUpperLimitMeters");
        PhysicsValidation.requireNonNegative(this.tractionMultiplier, "tractionMultiplier");
        PhysicsValidation.requireNonNegative(this.brakeDecelerationMetersPerSecondSquared, "brakeDecelerationMetersPerSecondSquared");
    }
}
