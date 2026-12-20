import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsSurfaceCategory } from "../surfaces/physics-surface-config.js";
export class VehicleAirborneConfig {
    referenceStepsPerSecond = 30;
    weightMultiplier = Math.fround(0.0007);
    angularMassWeightLimit = 3000;
    angularSpeedLimitPerReferenceStep = Math.fround(0.02);
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.weightMultiplier, "weightMultiplier");
        PhysicsValidation.requirePositive(this.angularMassWeightLimit, "angularMassWeightLimit");
        PhysicsValidation.requireNonNegative(this.angularSpeedLimitPerReferenceStep, "angularSpeedLimitPerReferenceStep");
    }
}
export class VehicleSurfaceResistanceConfig {
    referenceStepsPerSecond = 30;
    baseResistance = Math.fround(0.005);
    boggedSpeedPerReferenceStep = Math.fround(0.3);
    highSpeedResistanceLengthPerReferenceStep = Math.fround(0.3);
    minimumHighSpeedScale = Math.fround(0.2);
    offroadCapabilityScale = Math.fround(0.6);
    enhancedOffroadCapabilityScale = Math.fround(0.3);
    wetSurfaceThreshold = Math.fround(0.2);
    wetSandScaleBase = Math.fround(1.2);
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.baseResistance, "baseResistance");
        PhysicsValidation.requireNonNegative(this.boggedSpeedPerReferenceStep, "boggedSpeedPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.highSpeedResistanceLengthPerReferenceStep, "highSpeedResistanceLengthPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.minimumHighSpeedScale, "minimumHighSpeedScale");
        PhysicsValidation.requireNonNegative(this.offroadCapabilityScale, "offroadCapabilityScale");
        PhysicsValidation.requireNonNegative(this.enhancedOffroadCapabilityScale, "enhancedOffroadCapabilityScale");
        PhysicsValidation.requireUnit(this.wetSurfaceThreshold, "wetSurfaceThreshold");
        PhysicsValidation.requireNonNegative(this.wetSandScaleBase, "wetSandScaleBase");
    }
}
export class VehicleHighSpeedSuspensionConfig {
    referenceStepsPerSecond = 30;
    compressionDeltaThreshold = Math.fround(0.1);
    compressionDeltaDepthLimit = Math.fround(0.2);
    forwardSpeedDepthLimitPerReferenceStep = Math.fround(0.3);
    softCollisionImpulseScale = Math.fround(0.008);
    rightDirectionRemoval = Math.fround(0.9);
    depthMultiplier = 10;
    contactSpeedMultiplier = Math.fround(0.5);
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.compressionDeltaThreshold, "compressionDeltaThreshold");
        PhysicsValidation.requireNonNegative(this.compressionDeltaDepthLimit, "compressionDeltaDepthLimit");
        PhysicsValidation.requirePositive(this.forwardSpeedDepthLimitPerReferenceStep, "forwardSpeedDepthLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.softCollisionImpulseScale, "softCollisionImpulseScale");
        PhysicsValidation.requireNonNegative(this.rightDirectionRemoval, "rightDirectionRemoval");
        PhysicsValidation.requireNonNegative(this.depthMultiplier, "depthMultiplier");
        PhysicsValidation.requireNonNegative(this.contactSpeedMultiplier, "contactSpeedMultiplier");
    }
}
export var VehicleOperationalStatus;
(function (VehicleOperationalStatus) {
    VehicleOperationalStatus[VehicleOperationalStatus["playerControlled"] = 0] = "playerControlled";
    VehicleOperationalStatus[VehicleOperationalStatus["remoteControlled"] = 1] = "remoteControlled";
    VehicleOperationalStatus[VehicleOperationalStatus["abandoned"] = 2] = "abandoned";
    VehicleOperationalStatus[VehicleOperationalStatus["wrecked"] = 3] = "wrecked";
})(VehicleOperationalStatus || (VehicleOperationalStatus = {}));
export class VehicleRecoveryConfig {
    referenceStepsPerSecond = 30;
    playerRollSpeedThresholdPerReferenceStep = Math.fround(0.02);
    rollForcePerReferenceStep = Math.fround(0.0025);
    rollOrientationDotLimit = Math.fround(0.6);
    restFrameLimit = 10;
    abandonedForceLimitPerReferenceStep = Math.fround(0.003);
    abandonedTorqueLimitPerReferenceStep = Math.fround(0.0009);
    abandonedMovingSpeedLimitPerReferenceStep = Math.fround(0.005);
    wreckedForceLimitPerReferenceStep = Math.fround(0.006);
    wreckedTorqueLimitPerReferenceStep = Math.fround(0.0015);
    wreckedMovingSpeedLimitPerReferenceStep = Math.fround(0.015);
    specialVehicleForceLimitPerReferenceStep = Math.fround(0.009);
    specialVehicleTorqueLimitPerReferenceStep = Math.fround(0.003);
    specialVehicleMovingSpeedLimitPerReferenceStep = Math.fround(0.1);
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.playerRollSpeedThresholdPerReferenceStep, "playerRollSpeedThresholdPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.rollForcePerReferenceStep, "rollForcePerReferenceStep");
        PhysicsValidation.requireUnit(this.rollOrientationDotLimit, "rollOrientationDotLimit");
        if (!Number.isInteger(this.restFrameLimit) || this.restFrameLimit < 0)
            throw new RangeError("restFrameLimit is invalid.");
        PhysicsValidation.requireNonNegative(this.abandonedForceLimitPerReferenceStep, "abandonedForceLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.abandonedTorqueLimitPerReferenceStep, "abandonedTorqueLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.abandonedMovingSpeedLimitPerReferenceStep, "abandonedMovingSpeedLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.wreckedForceLimitPerReferenceStep, "wreckedForceLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.wreckedTorqueLimitPerReferenceStep, "wreckedTorqueLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.wreckedMovingSpeedLimitPerReferenceStep, "wreckedMovingSpeedLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.specialVehicleForceLimitPerReferenceStep, "specialVehicleForceLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.specialVehicleTorqueLimitPerReferenceStep, "specialVehicleTorqueLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.specialVehicleMovingSpeedLimitPerReferenceStep, "specialVehicleMovingSpeedLimitPerReferenceStep");
    }
}
export class VehicleDamageConfig {
    referenceStepsPerSecond = 30;
    fullHealth = 1000;
    collisionDamageMultiplier = 1;
    damageThreshold = 150;
    wheelDamageGripScale = Math.fround(0.5);
    burstTyreModifier = Math.fround(0.13);
    burstSpeedMaximumPerReferenceStep = Math.fround(0.3);
    burstPhysicalImpulsePerReferenceStep = Math.fround(0.03);
    usesVanRearDoors = false;
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requirePositive(this.fullHealth, "fullHealth");
        PhysicsValidation.requireNonNegative(this.collisionDamageMultiplier, "collisionDamageMultiplier");
        PhysicsValidation.requireNonNegative(this.damageThreshold, "damageThreshold");
        PhysicsValidation.requireNonNegative(this.wheelDamageGripScale, "wheelDamageGripScale");
        PhysicsValidation.requireNonNegative(this.burstTyreModifier, "burstTyreModifier");
        PhysicsValidation.requireNonNegative(this.burstSpeedMaximumPerReferenceStep, "burstSpeedMaximumPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.burstPhysicalImpulsePerReferenceStep, "burstPhysicalImpulsePerReferenceStep");
    }
}
export class VehicleAuxiliaryWheelContact {
    wheelIndex = 0;
    hasContact = false;
    contactPoint = PhysicsVector3.zero;
    contactNormal = PhysicsVector3.zero;
    surfaceId = 0;
    surfaceCategory = PhysicsSurfaceCategory.road;
    isRailTrack = false;
    rawLineFraction = 0;
    compression = 0;
    validate(expectedIndex) {
        if (!Number.isInteger(this.wheelIndex) || this.wheelIndex !== expectedIndex)
            throw new RangeError("wheelIndex is invalid.");
        if (!this.contactPoint.isFinite)
            throw new RangeError("contactPoint is invalid.");
        if (!this.contactNormal.isFinite)
            throw new RangeError("contactNormal is invalid.");
        if (!Number.isInteger(this.surfaceId) || this.surfaceId < 0)
            throw new RangeError("surfaceId is invalid.");
        if (!Number.isInteger(this.surfaceCategory) || this.surfaceCategory < 0 || this.surfaceCategory > 7) {
            throw new RangeError("surfaceCategory is invalid.");
        }
        PhysicsValidation.requireFinite(this.rawLineFraction, "rawLineFraction");
        PhysicsValidation.requireFinite(this.compression, "compression");
    }
}
