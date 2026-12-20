import { RigidBodyDynamicContactResponseConfig } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { RigidBodyStaticContactResponseConfig } from "../collision/rigid-body-static-contact-response-solver.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyConfig } from "../rigid-bodies/rigid-body-config.js";
import { RigidBodyControlConfig } from "../rigid-bodies/rigid-body-control-solver.js";
import { VehicleAirborneConfig, VehicleDamageConfig, VehicleHighSpeedSuspensionConfig, VehicleRecoveryConfig, VehicleSurfaceResistanceConfig, } from "./vehicle-auxiliary-config.js";
import { RigidBodyStaticCollisionStepConfig } from "./rigid-body-static-collision-step.js";
import { VehicleSuspensionResponseConfig } from "./vehicle-suspension-response-config.js";
import { VehicleTransmissionConfig } from "./vehicle-transmission-solver.js";
import { VehicleWheelForceConfig } from "./vehicle-wheel-force-config.js";
export var VehicleDriveLayout;
(function (VehicleDriveLayout) {
    VehicleDriveLayout[VehicleDriveLayout["rearWheelDrive"] = 0] = "rearWheelDrive";
    VehicleDriveLayout[VehicleDriveLayout["frontWheelDrive"] = 1] = "frontWheelDrive";
    VehicleDriveLayout[VehicleDriveLayout["allWheelDrive"] = 2] = "allWheelDrive";
})(VehicleDriveLayout || (VehicleDriveLayout = {}));
export var VehicleEngineKind;
(function (VehicleEngineKind) {
    VehicleEngineKind[VehicleEngineKind["combustion"] = 0] = "combustion";
    VehicleEngineKind[VehicleEngineKind["diesel"] = 1] = "diesel";
    VehicleEngineKind[VehicleEngineKind["electric"] = 2] = "electric";
})(VehicleEngineKind || (VehicleEngineKind = {}));
export var VehiclePhysicsFeatures;
(function (VehiclePhysicsFeatures) {
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["none"] = 0] = "none";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["disableHandbrake"] = 1] = "disableHandbrake";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["rearWheelSteering"] = 2] = "rearWheelSteering";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["handbrakeRearWheelSteering"] = 4] = "handbrakeRearWheelSteering";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["processRearWheelsFirst"] = 8] = "processRearWheelsFirst";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["offroadCapability"] = 16] = "offroadCapability";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["enhancedOffroadCapability"] = 32] = "enhancedOffroadCapability";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["tractionControl"] = 64] = "tractionControl";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["antiLockBrakes"] = 128] = "antiLockBrakes";
    VehiclePhysicsFeatures[VehiclePhysicsFeatures["nitrousInstalled"] = 256] = "nitrousInstalled";
})(VehiclePhysicsFeatures || (VehiclePhysicsFeatures = {}));
export class VehicleGearConfig {
    maximumSpeed = 0;
    shiftUpSpeed = 0;
    shiftDownSpeed = 0;
    validate() {
        PhysicsValidation.requireNonNegative(this.maximumSpeed, "maximumSpeed");
        PhysicsValidation.requireNonNegative(this.shiftUpSpeed, "shiftUpSpeed");
        PhysicsValidation.requireNonNegative(this.shiftDownSpeed, "shiftDownSpeed");
        if (this.shiftDownSpeed > this.shiftUpSpeed || this.shiftUpSpeed > this.maximumSpeed) {
            throw new RangeError("Gear speed thresholds are not ordered.");
        }
    }
}
export class VehiclePhysicsConfig {
    name = "";
    body = new RigidBodyConfig();
    bodyControl = new RigidBodyControlConfig();
    staticContactResponse = new RigidBodyStaticContactResponseConfig();
    staticCollisionStep = new RigidBodyStaticCollisionStepConfig();
    dynamicContactResponse = new RigidBodyDynamicContactResponseConfig();
    driveLayout = VehicleDriveLayout.rearWheelDrive;
    engineKind = VehicleEngineKind.combustion;
    features = VehiclePhysicsFeatures.none;
    gears = [];
    transmission = null;
    wheelForces = new VehicleWheelForceConfig();
    wheelContactHoldDurationSeconds = Math.fround(0.08);
    airborne = new VehicleAirborneConfig();
    surfaceResistance = new VehicleSurfaceResistanceConfig();
    highSpeedSuspension = new VehicleHighSpeedSuspensionConfig();
    recovery = new VehicleRecoveryConfig();
    damage = new VehicleDamageConfig();
    engineAcceleration = 8;
    engineInertia = 10;
    maximumForwardSpeed = 40;
    maximumReverseSpeed = 10;
    dragCoefficient = Math.fround(0.01);
    tractionMultiplier = 1;
    tractionLoss = 1;
    tractionBias = Math.fround(0.5);
    brakeDeceleration = 10;
    brakeBias = Math.fround(0.5);
    steeringLockRadians = Math.fround(0.61);
    suspensionForce = 1;
    suspensionDamping = Math.fround(0.1);
    suspensionHighSpeedCompressionDamping = 0;
    suspensionUpperLimit = Math.fround(0.3);
    suspensionLowerLimit = Math.fround(-0.1);
    suspensionFrontRearBias = Math.fround(0.5);
    suspensionAntiDiveMultiplier = 0;
    suspensionResponse = new VehicleSuspensionResponseConfig();
    collisionDamageMultiplier = 1;
    buoyancy = 1;
    validate() {
        if (this.body === null || this.body === undefined)
            throw new TypeError("body is required.");
        this.body.validate();
        if (this.bodyControl === null || this.bodyControl === undefined)
            throw new TypeError("bodyControl is required.");
        this.bodyControl.validate();
        if (this.staticContactResponse === null || this.staticContactResponse === undefined)
            throw new TypeError("staticContactResponse is required.");
        this.staticContactResponse.validate();
        if (this.staticCollisionStep === null || this.staticCollisionStep === undefined)
            throw new TypeError("staticCollisionStep is required.");
        this.staticCollisionStep.validate();
        if (this.dynamicContactResponse === null || this.dynamicContactResponse === undefined)
            throw new TypeError("dynamicContactResponse is required.");
        this.dynamicContactResponse.validate();
        if (!Number.isInteger(this.driveLayout) || this.driveLayout < 0 || this.driveLayout > 2)
            throw new RangeError("driveLayout is invalid.");
        if (!Number.isInteger(this.engineKind) || this.engineKind < 0 || this.engineKind > 2)
            throw new RangeError("engineKind is invalid.");
        if (!Array.isArray(this.gears))
            throw new TypeError("gears is required.");
        for (let index = 0; index < this.gears.length; index += 1) {
            const gear = this.gears[index];
            if (gear === undefined || gear === null)
                throw new TypeError("Gear entries cannot be null.");
            gear.validate();
        }
        if (this.transmission !== null)
            this.transmission.validate();
        if (this.wheelForces === null || this.wheelForces === undefined)
            throw new TypeError("wheelForces is required.");
        this.wheelForces.validate();
        PhysicsValidation.requirePositive(this.wheelContactHoldDurationSeconds, "wheelContactHoldDurationSeconds");
        if (this.airborne === null || this.airborne === undefined)
            throw new TypeError("airborne is required.");
        this.airborne.validate();
        if (this.surfaceResistance === null || this.surfaceResistance === undefined)
            throw new TypeError("surfaceResistance is required.");
        this.surfaceResistance.validate();
        if (this.highSpeedSuspension === null || this.highSpeedSuspension === undefined)
            throw new TypeError("highSpeedSuspension is required.");
        this.highSpeedSuspension.validate();
        if (this.recovery === null || this.recovery === undefined)
            throw new TypeError("recovery is required.");
        this.recovery.validate();
        if (this.damage === null || this.damage === undefined)
            throw new TypeError("damage is required.");
        this.damage.validate();
        PhysicsValidation.requireNonNegative(this.engineAcceleration, "engineAcceleration");
        PhysicsValidation.requireNonNegative(this.engineInertia, "engineInertia");
        PhysicsValidation.requirePositive(this.maximumForwardSpeed, "maximumForwardSpeed");
        PhysicsValidation.requirePositive(this.maximumReverseSpeed, "maximumReverseSpeed");
        PhysicsValidation.requireNonNegative(this.dragCoefficient, "dragCoefficient");
        PhysicsValidation.requireNonNegative(this.tractionMultiplier, "tractionMultiplier");
        PhysicsValidation.requireNonNegative(this.tractionLoss, "tractionLoss");
        PhysicsValidation.requireUnit(this.tractionBias, "tractionBias");
        PhysicsValidation.requireNonNegative(this.brakeDeceleration, "brakeDeceleration");
        PhysicsValidation.requireUnit(this.brakeBias, "brakeBias");
        PhysicsValidation.requireNonNegative(this.steeringLockRadians, "steeringLockRadians");
        PhysicsValidation.requireNonNegative(this.suspensionForce, "suspensionForce");
        PhysicsValidation.requireNonNegative(this.suspensionDamping, "suspensionDamping");
        PhysicsValidation.requireNonNegative(this.suspensionHighSpeedCompressionDamping, "suspensionHighSpeedCompressionDamping");
        PhysicsValidation.requireFinite(this.suspensionUpperLimit, "suspensionUpperLimit");
        PhysicsValidation.requireFinite(this.suspensionLowerLimit, "suspensionLowerLimit");
        if (this.suspensionLowerLimit > this.suspensionUpperLimit)
            throw new RangeError("Suspension lower limit exceeds upper limit.");
        PhysicsValidation.requireUnit(this.suspensionFrontRearBias, "suspensionFrontRearBias");
        PhysicsValidation.requireNonNegative(this.suspensionAntiDiveMultiplier, "suspensionAntiDiveMultiplier");
        if (this.suspensionResponse === null || this.suspensionResponse === undefined)
            throw new TypeError("suspensionResponse is required.");
        this.suspensionResponse.validate();
        PhysicsValidation.requireNonNegative(this.collisionDamageMultiplier, "collisionDamageMultiplier");
        PhysicsValidation.requireNonNegative(this.buoyancy, "buoyancy");
    }
}
