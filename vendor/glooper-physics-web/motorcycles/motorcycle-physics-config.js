import { RigidBodyConfig } from "../rigid-bodies/rigid-body-config.js";
import { PhysicsValidation } from "../core/physics-validation.js";
export class MotorcycleBalanceConfig {
    leanForwardCenterOfMass = 0;
    leanForwardForce = 0;
    leanBackCenterOfMass = 0;
    leanBackForce = 0;
    maximumLeanSine = 0;
    fullAnimationLeanRadians = 0;
    leanRetention = 0;
    speedSteering = 0;
    slipSteering = 0;
    unoccupiedCenterOfMassHeight = 0;
    wheelieAngleSine = 0;
    stoppieAngleSine = 0;
    wheelieSteering = 0;
    wheelieStability = 0;
    stoppieStability = 0;
    validate() {
        PhysicsValidation.requireFinite(this.leanForwardCenterOfMass, "leanForwardCenterOfMass");
        PhysicsValidation.requireFinite(this.leanForwardForce, "leanForwardForce");
        PhysicsValidation.requireFinite(this.leanBackCenterOfMass, "leanBackCenterOfMass");
        PhysicsValidation.requireFinite(this.leanBackForce, "leanBackForce");
        PhysicsValidation.requireUnit(this.maximumLeanSine, "maximumLeanSine");
        PhysicsValidation.requireNonNegative(this.fullAnimationLeanRadians, "fullAnimationLeanRadians");
        PhysicsValidation.requireUnit(this.leanRetention, "leanRetention");
        PhysicsValidation.requireFinite(this.speedSteering, "speedSteering");
        PhysicsValidation.requireFinite(this.slipSteering, "slipSteering");
        PhysicsValidation.requireFinite(this.unoccupiedCenterOfMassHeight, "unoccupiedCenterOfMassHeight");
        PhysicsValidation.requireFinite(this.wheelieAngleSine, "wheelieAngleSine");
        PhysicsValidation.requireFinite(this.stoppieAngleSine, "stoppieAngleSine");
        PhysicsValidation.requireFinite(this.wheelieSteering, "wheelieSteering");
        PhysicsValidation.requireFinite(this.wheelieStability, "wheelieStability");
        PhysicsValidation.requireFinite(this.stoppieStability, "stoppieStability");
    }
}
export class MotorcyclePhysicsConfig {
    body = new RigidBodyConfig();
    balance = new MotorcycleBalanceConfig();
    driving = null;
    gravityMetersPerSecondSquared = 20;
    referenceStepsPerSecond = 50;
    suspensionForce = 1;
    suspensionDamping = Math.fround(0.1);
    suspensionFrontRearBias = 0.5;
    suspensionUpperLimitMeters = 0;
    suspensionLowerLimitMeters = Math.fround(-0.2);
    validate() {
        if (this.body == null || this.balance == null)
            throw new TypeError("Motorcycle body and balance config are required.");
        this.body.validate();
        this.balance.validate();
        this.driving?.validate();
        PhysicsValidation.requirePositive(this.gravityMetersPerSecondSquared, "gravityMetersPerSecondSquared");
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.suspensionForce, "suspensionForce");
        PhysicsValidation.requireNonNegative(this.suspensionDamping, "suspensionDamping");
        PhysicsValidation.requireUnit(this.suspensionFrontRearBias, "suspensionFrontRearBias");
        PhysicsValidation.requireFinite(this.suspensionUpperLimitMeters, "suspensionUpperLimitMeters");
        PhysicsValidation.requireFinite(this.suspensionLowerLimitMeters, "suspensionLowerLimitMeters");
        if (this.suspensionUpperLimitMeters <= this.suspensionLowerLimitMeters)
            throw new RangeError("Motorcycle suspension travel must be positive.");
    }
}
