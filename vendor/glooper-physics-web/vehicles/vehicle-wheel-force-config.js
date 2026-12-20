import { PhysicsValidation } from "../core/physics-validation.js";
export class VehicleWheelForceConfig {
    referenceStepsPerSecond = 50;
    tractionDivisor = 250;
    tractionVelocityFraction = Math.fround(0.25);
    velocityFrequency = 1;
    rollingFrictionPerReferenceStep = Math.fround(0.9);
    handbrakeDemandPerReferenceStep = 20000;
    tractionFractionLimit = Math.fround(0.3);
    existingSpinGripLoss = Math.fround(0.2);
    lockedWheelSpeedThresholdPerReferenceStep = Math.fround(0.005);
    frontWheelHighSpeedThresholdPerReferenceStep = Math.fround(0.15);
    spinningAngularSpeedPerReferenceStep = Math.fround(-1.1);
    freeWheelForwardAngularLimitPerReferenceStep = 1;
    freeWheelReverseAngularLimitPerReferenceStep = -1;
    freeWheelForwardAngularChangePerFrame = Math.fround(0.1);
    freeWheelReverseAngularChangePerFrame = Math.fround(0.05);
    freeWheelAngularDamping = Math.fround(0.95);
    burstTyreGripMultiplier = Math.fround(0.5);
    burstTyreLateralModifier = Math.fround(0.13);
    burstTyreMaximumForwardSpeedPerReferenceStep = Math.fround(0.3);
    deterministicRandomSeed = 1;
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requirePositive(this.tractionDivisor, "tractionDivisor");
        PhysicsValidation.requireNonNegative(this.tractionVelocityFraction, "tractionVelocityFraction");
        PhysicsValidation.requirePositive(this.velocityFrequency, "velocityFrequency");
        PhysicsValidation.requireNonNegative(this.rollingFrictionPerReferenceStep, "rollingFrictionPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.handbrakeDemandPerReferenceStep, "handbrakeDemandPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.tractionFractionLimit, "tractionFractionLimit");
        PhysicsValidation.requireUnit(this.existingSpinGripLoss, "existingSpinGripLoss");
        PhysicsValidation.requireNonNegative(this.lockedWheelSpeedThresholdPerReferenceStep, "lockedWheelSpeedThresholdPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.frontWheelHighSpeedThresholdPerReferenceStep, "frontWheelHighSpeedThresholdPerReferenceStep");
        PhysicsValidation.requireFinite(this.spinningAngularSpeedPerReferenceStep, "spinningAngularSpeedPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.freeWheelForwardAngularLimitPerReferenceStep, "freeWheelForwardAngularLimitPerReferenceStep");
        PhysicsValidation.requireFinite(this.freeWheelReverseAngularLimitPerReferenceStep, "freeWheelReverseAngularLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.freeWheelForwardAngularChangePerFrame, "freeWheelForwardAngularChangePerFrame");
        PhysicsValidation.requireNonNegative(this.freeWheelReverseAngularChangePerFrame, "freeWheelReverseAngularChangePerFrame");
        PhysicsValidation.requireUnit(this.freeWheelAngularDamping, "freeWheelAngularDamping");
        PhysicsValidation.requireUnit(this.burstTyreGripMultiplier, "burstTyreGripMultiplier");
        PhysicsValidation.requireNonNegative(this.burstTyreLateralModifier, "burstTyreLateralModifier");
        PhysicsValidation.requireNonNegative(this.burstTyreMaximumForwardSpeedPerReferenceStep, "burstTyreMaximumForwardSpeedPerReferenceStep");
        if (!Number.isInteger(this.deterministicRandomSeed) || this.deterministicRandomSeed <= 0 || this.deterministicRandomSeed > 0xffffffff) {
            throw new RangeError("deterministicRandomSeed is invalid.");
        }
    }
}
