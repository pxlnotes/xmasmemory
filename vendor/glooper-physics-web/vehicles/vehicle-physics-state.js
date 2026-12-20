import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyState } from "../rigid-bodies/rigid-body-config.js";
import { VehicleAuxiliaryState } from "./vehicle-auxiliary-state.js";
export var VehicleWheelMotionState;
(function (VehicleWheelMotionState) {
    VehicleWheelMotionState[VehicleWheelMotionState["normal"] = 0] = "normal";
    VehicleWheelMotionState[VehicleWheelMotionState["spinning"] = 1] = "spinning";
    VehicleWheelMotionState[VehicleWheelMotionState["skidding"] = 2] = "skidding";
    VehicleWheelMotionState[VehicleWheelMotionState["locked"] = 3] = "locked";
})(VehicleWheelMotionState || (VehicleWheelMotionState = {}));
export var VehicleTyreState;
(function (VehicleTyreState) {
    VehicleTyreState[VehicleTyreState["intact"] = 0] = "intact";
    VehicleTyreState[VehicleTyreState["burst"] = 1] = "burst";
    VehicleTyreState[VehicleTyreState["missing"] = 2] = "missing";
})(VehicleTyreState || (VehicleTyreState = {}));
export class VehicleWheelState {
    hasContact = false;
    hasSupport = false;
    surfaceId = 0;
    contactPoint = PhysicsVector3.zero;
    contactNormal = PhysicsVector3.zero;
    suspensionCompression = 0;
    suspensionSpringImpulse = 0;
    suspensionDampingImpulse = 0;
    angularSpeed = 0;
    rotation = 0;
    motionState = VehicleWheelMotionState.normal;
    tyreState = VehicleTyreState.intact;
}
export class VehiclePhysicsState {
    body = new RigidBodyState();
    wheels;
    auxiliary;
    currentGear = 0;
    engineSpeed = 0;
    gasPedal = 0;
    brakePedal = 0;
    steeringAngle = 0;
    damage = 0;
    tyreTemperature = 1;
    isAirborne = false;
    supportedWheelCount = 0;
    constructor(wheelCount) {
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        this.wheels = new Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1)
            this.wheels[index] = new VehicleWheelState();
        this.auxiliary = new VehicleAuxiliaryState(wheelCount);
    }
    validate() {
        this.body.validate();
        PhysicsValidation.requireNonNegative(this.engineSpeed, "engineSpeed");
        PhysicsValidation.requireSignedUnit(this.gasPedal, "gasPedal");
        PhysicsValidation.requireUnit(this.brakePedal, "brakePedal");
        PhysicsValidation.requireFinite(this.steeringAngle, "steeringAngle");
        PhysicsValidation.requireNonNegative(this.damage, "damage");
        PhysicsValidation.requireNonNegative(this.tyreTemperature, "tyreTemperature");
        if (!Number.isInteger(this.supportedWheelCount) || this.supportedWheelCount < 0 ||
            this.supportedWheelCount > this.wheels.length)
            throw new RangeError("supportedWheelCount is invalid.");
        this.auxiliary.validate(this.wheels.length);
        for (let index = 0; index < this.wheels.length; index += 1) {
            const wheel = this.wheels[index];
            if (wheel === undefined || wheel === null)
                throw new TypeError("Wheel entries cannot be null.");
            if (!Number.isInteger(wheel.surfaceId) || wheel.surfaceId < 0)
                throw new RangeError("surfaceId is invalid.");
            if (!wheel.contactPoint.isFinite)
                throw new RangeError("contactPoint is invalid.");
            if (!wheel.contactNormal.isFinite)
                throw new RangeError("contactNormal is invalid.");
            PhysicsValidation.requireMaximum(wheel.suspensionCompression, 1, "suspensionCompression");
            PhysicsValidation.requireFinite(wheel.suspensionSpringImpulse, "suspensionSpringImpulse");
            PhysicsValidation.requireFinite(wheel.suspensionDampingImpulse, "suspensionDampingImpulse");
            PhysicsValidation.requireFinite(wheel.angularSpeed, "angularSpeed");
            PhysicsValidation.requireFinite(wheel.rotation, "rotation");
            if (!Number.isInteger(wheel.motionState) || wheel.motionState < 0 || wheel.motionState > 3) {
                throw new RangeError("motionState is invalid.");
            }
            if (!Number.isInteger(wheel.tyreState) || wheel.tyreState < 0 || wheel.tyreState > 2) {
                throw new RangeError("tyreState is invalid.");
            }
        }
    }
}
