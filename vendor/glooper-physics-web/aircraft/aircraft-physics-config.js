import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyConfig, RigidBodyAxisLocks } from "../rigid-bodies/rigid-body-config.js";
export var AircraftFlightModel;
(function (AircraftFlightModel) {
    AircraftFlightModel[AircraftFlightModel["fixedWing"] = 0] = "fixedWing";
    AircraftFlightModel[AircraftFlightModel["seaplane"] = 1] = "seaplane";
    AircraftFlightModel[AircraftFlightModel["remoteControlled"] = 2] = "remoteControlled";
})(AircraftFlightModel || (AircraftFlightModel = {}));
export var AircraftRequiredFeatures;
(function (AircraftRequiredFeatures) {
    AircraftRequiredFeatures[AircraftRequiredFeatures["none"] = 0] = "none";
    AircraftRequiredFeatures[AircraftRequiredFeatures["retractableLandingGear"] = 1] = "retractableLandingGear";
    AircraftRequiredFeatures[AircraftRequiredFeatures["windResponse"] = 2] = "windResponse";
    AircraftRequiredFeatures[AircraftRequiredFeatures["waterContact"] = 4] = "waterContact";
    AircraftRequiredFeatures[AircraftRequiredFeatures["thrustVectoring"] = 8] = "thrustVectoring";
    AircraftRequiredFeatures[AircraftRequiredFeatures["remoteControl"] = 16] = "remoteControl";
})(AircraftRequiredFeatures || (AircraftRequiredFeatures = {}));
export class AircraftAerodynamicsConfig {
    model = AircraftFlightModel.fixedWing;
    referenceStepsPerSecond = Math.fround(50.0);
    thrust = 0;
    thrustFallOff = 0;
    yaw = 0;
    yawStability = 0;
    sideSlip = 0;
    roll = 0;
    rollStability = 0;
    pitch = 0;
    pitchStability = 0;
    formLift = 0;
    attackLift = 0;
    moveResistance = Math.fround(1.0);
    pitchResistance = Math.fround(1.0);
    rollResistance = Math.fround(1.0);
    yawResistance = Math.fround(1.0);
    pitchSpeedResistance = 0;
    rollSpeedResistance = 0;
    yawSpeedResistance = 0;
    validate() {
        if (!Number.isInteger(this.model) || this.model < 0 || this.model > AircraftFlightModel.remoteControlled)
            throw new RangeError("Invalid aircraft flight model.");
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.thrust, "thrust");
        PhysicsValidation.requireFinite(this.thrustFallOff, "thrustFallOff");
        PhysicsValidation.requireFinite(this.yaw, "yaw");
        PhysicsValidation.requireFinite(this.yawStability, "yawStability");
        PhysicsValidation.requireFinite(this.sideSlip, "sideSlip");
        PhysicsValidation.requireFinite(this.roll, "roll");
        PhysicsValidation.requireFinite(this.rollStability, "rollStability");
        PhysicsValidation.requireFinite(this.pitch, "pitch");
        PhysicsValidation.requireFinite(this.pitchStability, "pitchStability");
        PhysicsValidation.requireFinite(this.formLift, "formLift");
        PhysicsValidation.requireFinite(this.attackLift, "attackLift");
        PhysicsValidation.requireNonNegative(this.moveResistance, "moveResistance");
        PhysicsValidation.requireNonNegative(this.pitchResistance, "pitchResistance");
        PhysicsValidation.requireNonNegative(this.rollResistance, "rollResistance");
        PhysicsValidation.requireNonNegative(this.yawResistance, "yawResistance");
        PhysicsValidation.requireNonNegative(this.pitchSpeedResistance, "pitchSpeedResistance");
        PhysicsValidation.requireNonNegative(this.rollSpeedResistance, "rollSpeedResistance");
        PhysicsValidation.requireNonNegative(this.yawSpeedResistance, "yawSpeedResistance");
    }
}
export class AircraftFlightExtensionsConfig {
    retractedGearResistance = 0;
    extendedGearLift = 0;
    windMultiplier = 0;
    validate() {
        PhysicsValidation.requireFinite(this.retractedGearResistance, "retractedGearResistance");
        PhysicsValidation.requireFinite(this.extendedGearLift, "extendedGearLift");
        PhysicsValidation.requireFinite(this.windMultiplier, "windMultiplier");
    }
}
export class AircraftGroundHandlingConfig {
    taxiAccelerationMetersPerSecondSquared = 0;
    brakeDecelerationMetersPerSecondSquared = 0;
    brakeBias = Math.fround(0.5);
    antiLockBrakes = false;
    steeringLockRadians = 0;
    tractionMultiplier = Math.fround(1.0);
    tractionLoss = Math.fround(1.0);
    tractionBias = Math.fround(0.5);
    suspensionForce = 0;
    suspensionDamping = 0;
    suspensionHighSpeedDamping = 0;
    suspensionUpperLimitMeters = 0;
    suspensionLowerLimitMeters = 0;
    suspensionFrontRearBias = Math.fround(0.5);
    suspensionAntiDiveMultiplier = 0;
    validate() {
        PhysicsValidation.requireNonNegative(this.taxiAccelerationMetersPerSecondSquared, "taxiAccelerationMetersPerSecondSquared");
        PhysicsValidation.requireNonNegative(this.brakeDecelerationMetersPerSecondSquared, "brakeDecelerationMetersPerSecondSquared");
        PhysicsValidation.requireUnit(this.brakeBias, "brakeBias");
        PhysicsValidation.requireNonNegative(this.steeringLockRadians, "steeringLockRadians");
        PhysicsValidation.requireNonNegative(this.tractionMultiplier, "tractionMultiplier");
        PhysicsValidation.requireNonNegative(this.tractionLoss, "tractionLoss");
        PhysicsValidation.requireUnit(this.tractionBias, "tractionBias");
        PhysicsValidation.requireNonNegative(this.suspensionForce, "suspensionForce");
        PhysicsValidation.requireNonNegative(this.suspensionDamping, "suspensionDamping");
        PhysicsValidation.requireNonNegative(this.suspensionHighSpeedDamping, "suspensionHighSpeedDamping");
        PhysicsValidation.requireFinite(this.suspensionUpperLimitMeters, "suspensionUpperLimitMeters");
        PhysicsValidation.requireFinite(this.suspensionLowerLimitMeters, "suspensionLowerLimitMeters");
        PhysicsValidation.requireUnit(this.suspensionFrontRearBias, "suspensionFrontRearBias");
        PhysicsValidation.requireNonNegative(this.suspensionAntiDiveMultiplier, "suspensionAntiDiveMultiplier");
        if (this.suspensionLowerLimitMeters > this.suspensionUpperLimitMeters)
            throw new RangeError("Aircraft suspension limits are reversed.");
    }
}
export class AircraftFlightResponseConfig {
    airRetentionPerReferenceStep = Math.fround(0.9994);
    maximumReferenceSpeed = Math.fround(1.5);
    maximumReferenceAngularSpeed = Math.fround(0.2);
    validate() {
        PhysicsValidation.requireUnit(this.airRetentionPerReferenceStep, "airRetentionPerReferenceStep");
        PhysicsValidation.requirePositive(this.airRetentionPerReferenceStep, "airRetentionPerReferenceStep");
        PhysicsValidation.requirePositive(this.maximumReferenceSpeed, "maximumReferenceSpeed");
        PhysicsValidation.requirePositive(this.maximumReferenceAngularSpeed, "maximumReferenceAngularSpeed");
    }
}
export class AircraftPhysicsConfig {
    requiredFeatures = AircraftRequiredFeatures.none;
    body = new RigidBodyConfig();
    aerodynamics = new AircraftAerodynamicsConfig();
    flightExtensions = new AircraftFlightExtensionsConfig();
    groundHandling = new AircraftGroundHandlingConfig();
    flightResponse = new AircraftFlightResponseConfig();
    gravityMetersPerSecondSquared = Math.fround(9.81);
    bodyDragCoefficient = 0;
    constructor() { this.body.linearDamping = 0; this.body.angularDamping = 0; }
    validate() {
        const known = AircraftRequiredFeatures.retractableLandingGear | AircraftRequiredFeatures.windResponse |
            AircraftRequiredFeatures.waterContact | AircraftRequiredFeatures.thrustVectoring | AircraftRequiredFeatures.remoteControl;
        if (!Number.isInteger(this.requiredFeatures) || (this.requiredFeatures & ~known) !== 0)
            throw new RangeError("Invalid aircraft required features.");
        if (this.body == null || this.aerodynamics == null || this.flightExtensions == null || this.groundHandling == null || this.flightResponse == null)
            throw new TypeError("Aircraft physics sections are required.");
        this.body.validate();
        this.aerodynamics.validate();
        this.flightExtensions.validate();
        this.groundHandling.validate();
        this.flightResponse.validate();
        PhysicsValidation.requireNonNegative(this.gravityMetersPerSecondSquared, "gravityMetersPerSecondSquared");
        PhysicsValidation.requireNonNegative(this.bodyDragCoefficient, "bodyDragCoefficient");
        if (this.body.isKinematic || !this.body.useGravity || !this.body.enableCollision || this.body.axisLocks !== RigidBodyAxisLocks.none)
            throw new Error("Aircraft requires an unlocked dynamic body with gravity and collision.");
    }
}
