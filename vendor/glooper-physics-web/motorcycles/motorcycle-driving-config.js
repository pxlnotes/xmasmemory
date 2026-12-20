import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
export class MotorcycleDrivingConfig {
    riderCenterOfMass = PhysicsVector3.zero;
    forwardGears = 5;
    maximumForwardSpeed = 40;
    maximumReverseSpeed = 2.5;
    engineAcceleration = 10;
    brakeDeceleration = 10;
    brakeFrontBias = 0.5;
    tractionMultiplier = 1;
    tractionLoss = Math.fround(0.9);
    tractionFrontBias = 0.5;
    steeringLockRadians = Math.fround(0.6);
    firstGearBoost = false;
    secondGearBoost = false;
    airResistance = Math.fround(0.005);
    wheelFriction = Math.fround(0.9);
    uprightForce = Math.fround(0.07);
    rollRetention = Math.fround(0.9);
    pitchRetention = Math.fround(0.9995);
    inputResponse = Math.fround(0.2);
    rearwardThrottleInfluence = 0.5;
    returnWheelieOnLeanRelease = false;
    wheelieReturnSpring = 8;
    wheelieReturnDamping = 4;
    wheelieReturnMaximumAcceleration = 6;
    surfaces = [];
    validate() {
        if (!this.riderCenterOfMass.isFinite || !Number.isInteger(this.forwardGears) || this.forwardGears < 1 || this.forwardGears > 16)
            throw new RangeError("Invalid motorcycle driving profile.");
        PhysicsValidation.requirePositive(this.maximumForwardSpeed, "maximumForwardSpeed");
        PhysicsValidation.requirePositive(this.maximumReverseSpeed, "maximumReverseSpeed");
        PhysicsValidation.requireNonNegative(this.engineAcceleration, "engineAcceleration");
        PhysicsValidation.requireNonNegative(this.brakeDeceleration, "brakeDeceleration");
        PhysicsValidation.requireUnit(this.brakeFrontBias, "brakeFrontBias");
        PhysicsValidation.requireNonNegative(this.tractionMultiplier, "tractionMultiplier");
        PhysicsValidation.requireUnit(this.tractionLoss, "tractionLoss");
        PhysicsValidation.requireUnit(this.tractionFrontBias, "tractionFrontBias");
        PhysicsValidation.requirePositive(this.steeringLockRadians, "steeringLockRadians");
        PhysicsValidation.requireNonNegative(this.airResistance, "airResistance");
        PhysicsValidation.requireNonNegative(this.wheelFriction, "wheelFriction");
        PhysicsValidation.requireNonNegative(this.uprightForce, "uprightForce");
        PhysicsValidation.requireUnit(this.rollRetention, "rollRetention");
        PhysicsValidation.requireUnit(this.pitchRetention, "pitchRetention");
        PhysicsValidation.requireUnit(this.inputResponse, "inputResponse");
        PhysicsValidation.requireUnit(this.rearwardThrottleInfluence, "rearwardThrottleInfluence");
        PhysicsValidation.requireNonNegative(this.wheelieReturnSpring, "wheelieReturnSpring");
        PhysicsValidation.requireNonNegative(this.wheelieReturnDamping, "wheelieReturnDamping");
        PhysicsValidation.requireNonNegative(this.wheelieReturnMaximumAcceleration, "wheelieReturnMaximumAcceleration");
        if (this.surfaces == null)
            throw new TypeError("surfaces is required.");
        for (let i = 0; i < this.surfaces.length; i++)
            this.surfaces[i]?.validate();
    }
}
export class MotorcycleControlInput {
    rearBrake;
    riderActive;
    throttle;
    steering;
    lean;
    constructor(throttle = 0, steering = 0, rearBrake = false, riderActive = false, lean = 0) {
        this.rearBrake = rearBrake;
        this.riderActive = riderActive;
        PhysicsValidation.requireSignedUnit(throttle, "throttle");
        PhysicsValidation.requireSignedUnit(steering, "steering");
        PhysicsValidation.requireSignedUnit(lean, "lean");
        this.throttle = Math.fround(throttle);
        this.steering = Math.fround(steering);
        this.lean = Math.fround(lean);
    }
}
