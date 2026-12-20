import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehiclePhysicsFeatures } from "./vehicle-physics-config.js";
import { VehicleTyreState, VehicleWheelMotionState, } from "./vehicle-physics-state.js";
import { VehicleWheelConfig, VehicleWheelPosition } from "./vehicle-geometry-config.js";
export class VehicleWheelForceContactSample {
    wheelIndex;
    hasCurrentContact;
    hasSupport;
    surfaceId;
    contactPoint;
    contactNormal;
    suspensionCompression;
    counterpartPointVelocity;
    surfaceTyreGrip;
    adhesiveLimit;
    wetGripMultiplier;
    isOffroadSurface;
    constructor(wheelIndex, hasCurrentContact, hasSupport, surfaceId, contactPoint, contactNormal, suspensionCompression, counterpartPointVelocity, surfaceTyreGrip, adhesiveLimit, wetGripMultiplier, isOffroadSurface) {
        this.wheelIndex = wheelIndex;
        this.hasCurrentContact = hasCurrentContact;
        this.hasSupport = hasSupport;
        this.surfaceId = surfaceId;
        this.contactPoint = contactPoint;
        this.contactNormal = contactNormal;
        this.suspensionCompression = suspensionCompression;
        this.counterpartPointVelocity = counterpartPointVelocity;
        this.surfaceTyreGrip = surfaceTyreGrip;
        this.adhesiveLimit = adhesiveLimit;
        this.wetGripMultiplier = wetGripMultiplier;
        this.isOffroadSurface = isOffroadSurface;
    }
}
export class VehicleWheelForceControlInput {
    gasPedal;
    brakePedal;
    handbrake;
    steeringAngle;
    secondarySteeringAngle;
    driveVelocityChange;
    applyPlayerGrip;
    constructor(gasPedal, brakePedal, handbrake, steeringAngle, secondarySteeringAngle, driveVelocityChange, applyPlayerGrip) {
        this.gasPedal = gasPedal;
        this.brakePedal = brakePedal;
        this.handbrake = handbrake;
        this.steeringAngle = steeringAngle;
        this.secondarySteeringAngle = secondarySteeringAngle;
        this.driveVelocityChange = driveVelocityChange;
        this.applyPlayerGrip = applyPlayerGrip;
    }
    /** @internal */ validate() {
        PhysicsValidation.requireSignedUnit(this.gasPedal, "gasPedal");
        PhysicsValidation.requireUnit(this.brakePedal, "brakePedal");
        PhysicsValidation.requireFinite(this.steeringAngle, "steeringAngle");
        PhysicsValidation.requireFinite(this.secondarySteeringAngle, "secondarySteeringAngle");
        PhysicsValidation.requireFinite(this.driveVelocityChange, "driveVelocityChange");
    }
}
export class VehicleWheelForceOutput {
    wheelIndex;
    hasCurrentContact;
    hasSupport;
    surfaceId;
    previousState;
    motionState;
    tyreState;
    driven;
    steered;
    handbraked;
    contactPoint;
    contactNormal;
    forwardDirection;
    rightDirection;
    contactSpeed;
    longitudinalContactSpeed;
    lateralContactSpeed;
    surfaceTyreGrip;
    adhesion;
    driveThrust;
    brakeDemand;
    requestedLongitudinalCorrection;
    requestedLateralCorrection;
    appliedLongitudinalCorrection;
    appliedLateralCorrection;
    slipDemandRatio;
    longitudinalSlip;
    wheelAngularSpeed;
    wheelRotation;
    moveImpulse;
    turnImpulse;
    constructor(wheelIndex, hasCurrentContact, hasSupport, surfaceId, previousState, motionState, tyreState, driven, steered, handbraked, contactPoint, contactNormal, forwardDirection, rightDirection, contactSpeed, longitudinalContactSpeed, lateralContactSpeed, surfaceTyreGrip, adhesion, driveThrust, brakeDemand, requestedLongitudinalCorrection, requestedLateralCorrection, appliedLongitudinalCorrection, appliedLateralCorrection, slipDemandRatio, longitudinalSlip, wheelAngularSpeed, wheelRotation, moveImpulse, turnImpulse) {
        this.wheelIndex = wheelIndex;
        this.hasCurrentContact = hasCurrentContact;
        this.hasSupport = hasSupport;
        this.surfaceId = surfaceId;
        this.previousState = previousState;
        this.motionState = motionState;
        this.tyreState = tyreState;
        this.driven = driven;
        this.steered = steered;
        this.handbraked = handbraked;
        this.contactPoint = contactPoint;
        this.contactNormal = contactNormal;
        this.forwardDirection = forwardDirection;
        this.rightDirection = rightDirection;
        this.contactSpeed = contactSpeed;
        this.longitudinalContactSpeed = longitudinalContactSpeed;
        this.lateralContactSpeed = lateralContactSpeed;
        this.surfaceTyreGrip = surfaceTyreGrip;
        this.adhesion = adhesion;
        this.driveThrust = driveThrust;
        this.brakeDemand = brakeDemand;
        this.requestedLongitudinalCorrection = requestedLongitudinalCorrection;
        this.requestedLateralCorrection = requestedLateralCorrection;
        this.appliedLongitudinalCorrection = appliedLongitudinalCorrection;
        this.appliedLateralCorrection = appliedLateralCorrection;
        this.slipDemandRatio = slipDemandRatio;
        this.longitudinalSlip = longitudinalSlip;
        this.wheelAngularSpeed = wheelAngularSpeed;
        this.wheelRotation = wheelRotation;
        this.moveImpulse = moveImpulse;
        this.turnImpulse = turnImpulse;
    }
}
export class VehicleWheelForceFrame {
    wheels;
    currentSupportedWheelCount = 0;
    currentDrivenWheelsOnGround = 0;
    currentMoveImpulse = PhysicsVector3.zero;
    currentTurnImpulse = PhysicsVector3.zero;
    constructor(wheelCount) {
        this.wheels = new Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1) {
            this.wheels[index] = VehicleWheelForceSolver.emptyOutput(index);
        }
    }
    get supportedWheelCount() { return this.currentSupportedWheelCount; }
    get drivenWheelsOnGround() { return this.currentDrivenWheelsOnGround; }
    get moveImpulse() { return this.currentMoveImpulse; }
    get turnImpulse() { return this.currentTurnImpulse; }
    /** @internal */
    static create(wheelCount) {
        return new VehicleWheelForceFrame(wheelCount);
    }
    /** @internal */
    setSummary(supportedWheelCount, drivenWheelsOnGround, moveImpulse, turnImpulse) {
        this.currentSupportedWheelCount = supportedWheelCount;
        this.currentDrivenWheelsOnGround = drivenWheelsOnGround;
        this.currentMoveImpulse = moveImpulse;
        this.currentTurnImpulse = turnImpulse;
    }
}
class WheelResponse {
    motionState;
    adhesion;
    requestedForward;
    requestedRight;
    appliedForward;
    appliedRight;
    slipDemandRatio;
    moveImpulse;
    turnImpulse;
    constructor(motionState, adhesion, requestedForward, requestedRight, appliedForward, appliedRight, slipDemandRatio, moveImpulse, turnImpulse) {
        this.motionState = motionState;
        this.adhesion = adhesion;
        this.requestedForward = requestedForward;
        this.requestedRight = requestedRight;
        this.appliedForward = appliedForward;
        this.appliedRight = appliedRight;
        this.slipDemandRatio = slipDemandRatio;
        this.moveImpulse = moveImpulse;
        this.turnImpulse = turnImpulse;
    }
}
export class VehicleWheelForceSolver {
    static wheelCount = 4;
    static epsilon = 0.000001;
    contacts;
    referenceContactSpeeds;
    bodyRelativeContactPoints;
    hasCurrentContact = new Array(VehicleWheelForceSolver.wheelCount).fill(false);
    hasSupport = new Array(VehicleWheelForceSolver.wheelCount).fill(false);
    frame = VehicleWheelForceFrame.create(VehicleWheelForceSolver.wheelCount);
    randomSeed;
    constructor(deterministicRandomSeed = 1) {
        if (!Number.isInteger(deterministicRandomSeed) || deterministicRandomSeed <= 0 || deterministicRandomSeed > 0xffffffff) {
            throw new RangeError("deterministicRandomSeed is invalid.");
        }
        this.randomSeed = deterministicRandomSeed >>> 0;
        this.contacts = new Array(VehicleWheelForceSolver.wheelCount);
        this.referenceContactSpeeds = new Array(VehicleWheelForceSolver.wheelCount);
        this.bodyRelativeContactPoints = new Array(VehicleWheelForceSolver.wheelCount);
        for (let index = 0; index < VehicleWheelForceSolver.wheelCount; index += 1) {
            this.contacts[index] = new VehicleWheelForceContactSample(index, false, false, 0, PhysicsVector3.zero, PhysicsVector3.zero, 0, PhysicsVector3.zero, 0, 0, 0, false);
            this.referenceContactSpeeds[index] = PhysicsVector3.zero;
            this.bodyRelativeContactPoints[index] = PhysicsVector3.zero;
        }
    }
    captureDeterministicState() { return this.randomSeed; }
    restoreDeterministicState(state) { this.randomSeed = state >>> 0; }
    resolve(vehicle, preparedContacts, control, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (preparedContacts === null || preparedContacts === undefined)
            throw new TypeError("preparedContacts is required.");
        if (preparedContacts.length !== VehicleWheelForceSolver.wheelCount ||
            vehicle.geometry.wheels.length !== VehicleWheelForceSolver.wheelCount ||
            vehicle.state.wheels.length !== VehicleWheelForceSolver.wheelCount) {
            throw new RangeError("Vehicle wheel-force solver requires four canonical wheels.");
        }
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        control.validate();
        const physics = vehicle.physics;
        const tuning = physics.wheelForces;
        const referenceRate = tuning.referenceStepsPerSecond;
        const referenceTimeStep = deltaSeconds * referenceRate;
        const body = vehicle.body;
        const bodyForward = VehicleWheelForceSolver.getWorldAxis(body.state.transform, vehicle.geometry.localForwardAxis, PhysicsVector3.unitZ);
        const bodyRight = VehicleWheelForceSolver.getWorldAxis(body.state.transform, vehicle.geometry.localRightAxis, PhysicsVector3.unitX);
        const bodyUp = VehicleWheelForceSolver.getWorldAxis(body.state.transform, vehicle.geometry.localUpAxis, PhysicsVector3.unitY);
        let supportedWheelCount = 0;
        let drivenWheelsOnGround = 0;
        for (let index = 0; index < VehicleWheelForceSolver.wheelCount; index += 1) {
            const sample = preparedContacts[index];
            const wheel = vehicle.geometry.wheels[index];
            if (sample === undefined || wheel === undefined)
                throw new TypeError("Wheel data cannot be null.");
            VehicleWheelForceSolver.validateCanonicalWheel(index, wheel, sample);
            this.contacts[index] = sample;
            this.hasCurrentContact[index] = sample.hasCurrentContact;
            this.hasSupport[index] = sample.hasSupport && vehicle.state.wheels[index]?.tyreState !== VehicleTyreState.missing;
            this.referenceContactSpeeds[index] = PhysicsVector3.zero;
            this.bodyRelativeContactPoints[index] = PhysicsVector3.zero;
            if (!this.hasSupport[index])
                continue;
            const relative = PhysicsVector3.subtract(sample.contactPoint, body.state.transform.position);
            this.bodyRelativeContactPoints[index] = relative;
            this.referenceContactSpeeds[index] = PhysicsVector3.divide(PhysicsVector3.subtract(body.getVelocityAtBodyRelativePoint(relative), sample.counterpartPointVelocity), referenceRate);
            supportedWheelCount += 1;
            if (wheel.isDriven)
                drivenWheelsOnGround += 1;
        }
        const totals = { move: PhysicsVector3.zero, turn: PhysicsVector3.zero };
        const referenceBrake = physics.brakeDeceleration / (referenceRate * referenceRate) * control.brakePedal * referenceTimeStep;
        let referenceTraction = physics.tractionMultiplier / tuning.tractionDivisor;
        referenceTraction *= tuning.tractionVelocityFraction / tuning.velocityFrequency;
        const rearFirst = VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.processRearWheelsFirst);
        if (rearFirst) {
            this.processAxle(vehicle, control, false, referenceBrake, referenceTraction, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
            this.processAxle(vehicle, control, true, referenceBrake, referenceTraction, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
        }
        else {
            this.processAxle(vehicle, control, true, referenceBrake, referenceTraction, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
            this.processAxle(vehicle, control, false, referenceBrake, referenceTraction, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
        }
        for (let index = 0; index < VehicleWheelForceSolver.wheelCount; index += 1) {
            if (!this.hasSupport[index])
                this.advanceFreeWheel(vehicle, index, control, referenceTimeStep, referenceRate, bodyForward, bodyRight);
        }
        vehicle.state.supportedWheelCount = supportedWheelCount;
        vehicle.state.isAirborne = supportedWheelCount === 0;
        this.frame.setSummary(supportedWheelCount, drivenWheelsOnGround, totals.move, totals.turn);
        return this.frame;
    }
    reset(deterministicRandomSeed = 1) {
        if (!Number.isInteger(deterministicRandomSeed) || deterministicRandomSeed <= 0 || deterministicRandomSeed > 0xffffffff)
            throw new RangeError("deterministicRandomSeed is invalid.");
        this.randomSeed = deterministicRandomSeed >>> 0;
        for (let index = 0; index < VehicleWheelForceSolver.wheelCount; index += 1) {
            this.contacts[index] = new VehicleWheelForceContactSample(index, false, false, 0, PhysicsVector3.zero, PhysicsVector3.zero, 0, PhysicsVector3.zero, 0, 0, 0, false);
            this.referenceContactSpeeds[index] = PhysicsVector3.zero;
            this.bodyRelativeContactPoints[index] = PhysicsVector3.zero;
            this.hasCurrentContact[index] = false;
            this.hasSupport[index] = false;
            this.frame.wheels[index] = VehicleWheelForceSolver.emptyOutput(index);
        }
        this.frame.setSummary(0, 0, PhysicsVector3.zero, PhysicsVector3.zero);
    }
    processAxle(vehicle, control, front, referenceBrake, referenceTraction, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals) {
        const leftIndex = front ? 0 : 1;
        const rightIndex = front ? 2 : 3;
        const physics = vehicle.physics;
        const tuning = physics.wheelForces;
        const driveWheels = vehicle.geometry.wheels[leftIndex].isDriven;
        let suspensionBias = 2 * physics.suspensionFrontRearBias;
        if (!front)
            suspensionBias = 2 - suspensionBias;
        let axleBrake = referenceBrake;
        let axleTraction = referenceTraction;
        let handbraked = false;
        if (!front) {
            const rearWheelSteer = VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.handbrakeRearWheelSteering);
            handbraked = control.handbrake && !VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.disableHandbrake) && !rearWheelSteer;
            if (handbraked)
                axleBrake = tuning.handbrakeDemandPerReferenceStep;
            else if (driveWheels && !VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.nitrousInstalled))
                axleTraction *= vehicle.state.tyreTemperature;
        }
        const brakeBias = front ? 2 * physics.brakeBias : 2 - 2 * physics.brakeBias;
        const tractionBias = front ? 2 * physics.tractionBias : 2 - 2 * physics.tractionBias;
        const steerRear = VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.rearWheelSteering);
        const steered = front ? !steerRear : steerRear || VehicleWheelForceSolver.hasFeature(physics.features, VehiclePhysicsFeatures.handbrakeRearWheelSteering);
        const steerAngle = front ? control.steeringAngle : steerRear ? -control.steeringAngle : control.secondarySteeringAngle;
        this.processSingleWheel(vehicle, control, leftIndex, driveWheels, handbraked, steered, steerAngle, suspensionBias, axleTraction, tractionBias, axleBrake * brakeBias, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
        this.processSingleWheel(vehicle, control, rightIndex, driveWheels, handbraked, steered, steerAngle, suspensionBias, axleTraction, tractionBias, axleBrake * brakeBias, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals);
    }
    processSingleWheel(vehicle, control, index, driven, handbraked, steered, steerAngle, suspensionBias, axleTraction, tractionBias, referenceWheelBrake, referenceTimeStep, referenceRate, supportedWheelCount, bodyForward, bodyRight, bodyUp, totals) {
        if (!this.hasSupport[index])
            return;
        const contact = this.contacts[index];
        const wheelState = vehicle.state.wheels[index];
        const wheel = vehicle.geometry.wheels[index];
        if (wheelState === undefined || wheel === undefined)
            throw new TypeError("Wheel data cannot be null.");
        const tuning = vehicle.physics.wheelForces;
        const normal = VehicleWheelForceSolver.normalizeOrFallback(contact.contactNormal, bodyUp);
        let wheelForward = PhysicsVector3.subtract(bodyForward, PhysicsVector3.multiply(normal, PhysicsVector3.dot(bodyForward, normal)));
        wheelForward = VehicleWheelForceSolver.normalizeOrFallback(wheelForward, bodyForward);
        let wheelRight = VehicleWheelForceSolver.normalizeOrFallback(PhysicsVector3.cross(normal, wheelForward), bodyRight);
        if (steered) {
            const sine = Math.sin(steerAngle);
            const cosine = Math.cos(steerAngle);
            const originalForward = wheelForward;
            wheelForward = PhysicsVector3.subtract(PhysicsVector3.multiply(originalForward, cosine), PhysicsVector3.multiply(wheelRight, sine));
            wheelRight = PhysicsVector3.add(PhysicsVector3.multiply(originalForward, sine), PhysicsVector3.multiply(wheelRight, cosine));
        }
        let adhesion = contact.adhesiveLimit * axleTraction;
        if (control.applyPlayerGrip) {
            adhesion *= contact.wetGripMultiplier;
            adhesion *= Math.min(suspensionBias * vehicle.physics.suspensionForce * 4 * (1 - contact.suspensionCompression), 2);
            if (contact.isOffroadSurface) {
                if (VehicleWheelForceSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.enhancedOffroadCapability))
                    adhesion *= 1.4;
                else if (VehicleWheelForceSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.offroadCapability))
                    adhesion *= 1.15;
            }
        }
        if (wheelState.tyreState === VehicleTyreState.burst)
            adhesion *= tuning.burstTyreGripMultiplier;
        adhesion *= tractionBias;
        let burstLateralOffset = 0;
        const referenceContactSpeed = this.referenceContactSpeeds[index];
        if (wheelState.tyreState === VehicleTyreState.burst && PhysicsVector3.dot(wheelRight, referenceContactSpeed) !== 0) {
            const forwardSpeed = Math.min(PhysicsVector3.dot(wheelForward, referenceContactSpeed), tuning.burstTyreMaximumForwardSpeedPerReferenceStep);
            burstLateralOffset = forwardSpeed * this.nextRandom(-tuning.burstTyreLateralModifier, tuning.burstTyreLateralModifier);
        }
        const referenceThrust = driven ? control.driveVelocityChange / referenceRate : 0;
        const response = VehicleWheelForceSolver.processWheel(vehicle, control, index, wheelForward, wheelRight, referenceContactSpeed, this.bodyRelativeContactPoints[index], supportedWheelCount, referenceThrust, referenceWheelBrake, adhesion, burstLateralOffset, wheelState.motionState, referenceTimeStep, referenceRate);
        totals.move = PhysicsVector3.add(totals.move, response.moveImpulse);
        totals.turn = PhysicsVector3.add(totals.turn, response.turnImpulse);
        let finalState = response.motionState;
        if (driven && control.gasPedal < 0 && finalState === VehicleWheelMotionState.spinning)
            finalState = VehicleWheelMotionState.normal;
        const previousState = wheelState.motionState;
        wheelState.motionState = finalState;
        const referenceAngularSpeed = VehicleWheelForceSolver.processWheelRotation(finalState, wheelForward, referenceContactSpeed, wheel.radius, tuning);
        wheelState.angularSpeed = referenceAngularSpeed * referenceRate;
        wheelState.rotation += referenceTimeStep * referenceAngularSpeed;
        wheelState.hasContact = this.hasCurrentContact[index];
        wheelState.hasSupport = true;
        wheelState.surfaceId = contact.surfaceId;
        wheelState.contactPoint = contact.contactPoint;
        wheelState.contactNormal = normal;
        wheelState.suspensionCompression = contact.suspensionCompression;
        const longitudinalContactSpeed = PhysicsVector3.dot(wheelForward, referenceContactSpeed);
        const lateralContactSpeed = PhysicsVector3.dot(wheelRight, referenceContactSpeed);
        const longitudinalSlip = longitudinalContactSpeed + referenceAngularSpeed * wheel.radius;
        this.frame.wheels[index] = new VehicleWheelForceOutput(index, this.hasCurrentContact[index], true, contact.surfaceId, previousState, finalState, wheelState.tyreState, driven, steered, handbraked, contact.contactPoint, normal, wheelForward, wheelRight, PhysicsVector3.multiply(referenceContactSpeed, referenceRate), longitudinalContactSpeed * referenceRate, lateralContactSpeed * referenceRate, contact.surfaceTyreGrip, response.adhesion * referenceRate, referenceThrust * referenceRate, referenceWheelBrake * referenceRate, response.requestedForward * referenceRate, response.requestedRight * referenceRate, response.appliedForward * referenceRate, response.appliedRight * referenceRate, response.slipDemandRatio, longitudinalSlip * referenceRate, wheelState.angularSpeed, wheelState.rotation, response.moveImpulse, response.turnImpulse);
    }
    advanceFreeWheel(vehicle, index, control, referenceTimeStep, referenceRate, bodyForward, bodyRight) {
        const wheel = vehicle.geometry.wheels[index];
        const wheelState = vehicle.state.wheels[index];
        if (wheel === undefined || wheelState === undefined)
            throw new TypeError("Wheel data cannot be null.");
        const tuning = vehicle.physics.wheelForces;
        let angularSpeed = wheelState.angularSpeed / referenceRate;
        if (wheel.isDriven && control.driveVelocityChange !== 0) {
            if (control.driveVelocityChange > 0) {
                if (angularSpeed < tuning.freeWheelForwardAngularLimitPerReferenceStep)
                    angularSpeed -= tuning.freeWheelForwardAngularChangePerFrame;
            }
            else if (angularSpeed > tuning.freeWheelReverseAngularLimitPerReferenceStep)
                angularSpeed += tuning.freeWheelReverseAngularChangePerFrame;
        }
        else
            angularSpeed *= tuning.freeWheelAngularDamping;
        wheelState.angularSpeed = angularSpeed * referenceRate;
        wheelState.rotation += referenceTimeStep * angularSpeed;
        wheelState.hasContact = false;
        wheelState.hasSupport = false;
        const contact = this.contacts[index];
        wheelState.surfaceId = contact.surfaceId;
        wheelState.contactPoint = contact.contactPoint;
        wheelState.contactNormal = contact.contactNormal;
        wheelState.suspensionCompression = contact.suspensionCompression;
        this.frame.wheels[index] = new VehicleWheelForceOutput(index, false, false, contact.surfaceId, wheelState.motionState, wheelState.motionState, wheelState.tyreState, wheel.isDriven, false, false, contact.contactPoint, contact.contactNormal, bodyForward, bodyRight, PhysicsVector3.zero, 0, 0, 0, 0, wheel.isDriven ? control.driveVelocityChange : 0, 0, 0, 0, 0, 0, 0, 0, wheelState.angularSpeed, wheelState.rotation, PhysicsVector3.zero, PhysicsVector3.zero);
    }
    static processWheel(vehicle, control, wheelIndex, wheelForward, wheelRight, referenceContactSpeed, bodyRelativeContactPoint, wheelsOnGround, thrust, brakeValue, adhesionValue, burstLateralOffset, previousState, referenceTimeStep, referenceRate) {
        const tuning = vehicle.physics.wheelForces;
        let right = 0;
        let forward = 0;
        const contactSpeedForward = PhysicsVector3.dot(wheelForward, referenceContactSpeed);
        const contactSpeedRight = PhysicsVector3.dot(wheelRight, referenceContactSpeed);
        let brake = brakeValue;
        let adhesion = adhesionValue * referenceTimeStep;
        const braking = brake !== 0;
        const driving = !braking && thrust !== 0;
        const alreadySkidding = previousState !== VehicleWheelMotionState.normal;
        if (alreadySkidding) {
            adhesion *= vehicle.physics.tractionLoss;
            if (previousState === VehicleWheelMotionState.spinning && control.applyPlayerGrip)
                adhesion *= 1 - Math.abs(control.gasPedal) * tuning.existingSpinGripLoss;
        }
        let wheelState = VehicleWheelMotionState.normal;
        if (contactSpeedRight !== 0)
            right = -(contactSpeedRight / wheelsOnGround) + burstLateralOffset;
        if (driving) {
            forward = thrust;
            right = VehicleWheelForceSolver.clamp(right, -adhesion, adhesion);
        }
        else if (contactSpeedForward !== 0) {
            forward = -contactSpeedForward / wheelsOnGround;
            if (!braking && Math.abs(control.gasPedal) < 0.01)
                brake = tuning.rollingFrictionPerReferenceStep / vehicle.body.config.mass;
            if (brake > adhesion) {
                if (Math.abs(contactSpeedForward) > tuning.lockedWheelSpeedThresholdPerReferenceStep)
                    wheelState = VehicleWheelMotionState.locked;
            }
            else
                forward = VehicleWheelForceSolver.clamp(forward, -brake, brake);
        }
        const requestedForward = forward;
        const requestedRight = right;
        const speedSquared = right * right + forward * forward;
        const slipDemandRatio = adhesion > VehicleWheelForceSolver.epsilon
            ? Math.sqrt(speedSquared) / adhesion : speedSquared > VehicleWheelForceSolver.epsilon ? Number.POSITIVE_INFINITY : 0;
        if (speedSquared > adhesion * adhesion) {
            if (wheelState !== VehicleWheelMotionState.locked) {
                let tractionLimit = tuning.tractionFractionLimit;
                if (contactSpeedForward > tuning.frontWheelHighSpeedThresholdPerReferenceStep && VehicleWheelForceSolver.isFrontWheel(wheelIndex))
                    tractionLimit += tractionLimit;
                wheelState = driving && tractionLimit * adhesion < Math.abs(forward) ? VehicleWheelMotionState.spinning : VehicleWheelMotionState.skidding;
            }
            let tractionLoss = alreadySkidding ? 1 : vehicle.physics.tractionLoss;
            if (!alreadySkidding && wheelState === VehicleWheelMotionState.spinning && control.applyPlayerGrip)
                tractionLoss *= 1 - Math.abs(control.gasPedal) * tuning.existingSpinGripLoss;
            const speed = Math.sqrt(speedSquared);
            if (speed > VehicleWheelForceSolver.epsilon) {
                forward *= adhesion * tractionLoss / speed;
                right *= adhesion * tractionLoss / speed;
            }
        }
        let moveImpulse = PhysicsVector3.zero;
        let turnImpulse = PhysicsVector3.zero;
        if (forward !== 0 || right !== 0) {
            let separateTurnForce = false;
            const totalSpeed = PhysicsVector3.add(PhysicsVector3.multiply(wheelForward, forward), PhysicsVector3.multiply(wheelRight, right));
            let turnDirection = totalSpeed;
            if (vehicle.physics.suspensionAntiDiveMultiplier > 0) {
                if (braking) {
                    separateTurnForce = true;
                    turnDirection = PhysicsVector3.subtract(turnDirection, PhysicsVector3.multiply(wheelForward, vehicle.physics.suspensionAntiDiveMultiplier * forward));
                }
                else if (driving) {
                    separateTurnForce = true;
                    turnDirection = PhysicsVector3.subtract(turnDirection, PhysicsVector3.multiply(wheelForward, 0.5 * vehicle.physics.suspensionAntiDiveMultiplier * forward));
                }
            }
            const speed = totalSpeed.length();
            const turnSpeed = separateTurnForce ? turnDirection.length() : speed;
            const direction = VehicleWheelForceSolver.normalizeSource(totalSpeed);
            turnDirection = separateTurnForce ? VehicleWheelForceSolver.normalizeSource(turnDirection) : direction;
            const referenceMoveImpulse = PhysicsVector3.multiply(direction, speed * vehicle.body.config.mass);
            const effectiveMass = VehicleWheelForceSolver.getMass(vehicle, bodyRelativeContactPoint, turnDirection);
            const referenceTurnImpulse = PhysicsVector3.multiply(turnDirection, turnSpeed * effectiveMass);
            moveImpulse = PhysicsVector3.multiply(referenceMoveImpulse, referenceRate);
            turnImpulse = PhysicsVector3.multiply(referenceTurnImpulse, referenceRate);
            vehicle.body.applyImpulse(moveImpulse);
            vehicle.body.applyAngularImpulse(PhysicsVector3.cross(PhysicsVector3.subtract(bodyRelativeContactPoint, vehicle.body.bodyRelativeCenterOfMass), turnImpulse));
        }
        return new WheelResponse(wheelState, adhesion, requestedForward, requestedRight, forward, right, slipDemandRatio, moveImpulse, turnImpulse);
    }
    static processWheelRotation(state, forward, speed, radius, tuning) {
        if (state === VehicleWheelMotionState.spinning)
            return tuning.spinningAngularSpeedPerReferenceStep;
        if (state === VehicleWheelMotionState.locked)
            return 0;
        return -PhysicsVector3.dot(forward, speed) / radius;
    }
    static getMass(vehicle, position, direction) {
        return 1 / (PhysicsVector3.cross(position, direction).lengthSquared() / vehicle.body.config.angularMass + 1 / vehicle.body.config.mass);
    }
    nextRandom(minimum, maximum) {
        this.randomSeed = (Math.imul(this.randomSeed, 214013) + 2531011) >>> 0;
        const unit = ((this.randomSeed >>> 16) & 0x7fff) / 32767;
        return minimum + (maximum - minimum) * unit;
    }
    static validateCanonicalWheel(index, wheel, contact) {
        if (wheel.index !== index || wheel.position !== index || contact.wheelIndex !== index)
            throw new Error("Wheel data is not in front-left, rear-left, front-right, rear-right order.");
        if (!Number.isInteger(contact.surfaceId) || contact.surfaceId < 0 || !contact.contactPoint.isFinite ||
            !contact.contactNormal.isFinite || !contact.counterpartPointVelocity.isFinite ||
            !VehicleWheelForceSolver.isValidSuspensionCompression(contact.suspensionCompression) ||
            !VehicleWheelForceSolver.isFiniteNonNegative(contact.surfaceTyreGrip) ||
            !VehicleWheelForceSolver.isFiniteNonNegative(contact.adhesiveLimit) ||
            !VehicleWheelForceSolver.isFiniteNonNegative(contact.wetGripMultiplier))
            throw new RangeError("contact is invalid.");
    }
    static isFrontWheel(index) { return index === 0 || index === 2; }
    static hasFeature(features, feature) { return (features & feature) === feature; }
    static normalizeOrFallback(value, fallback) { return value.lengthSquared() > VehicleWheelForceSolver.epsilon ? PhysicsVector3.normalize(value) : fallback; }
    static getWorldAxis(transform, localAxis, fallback) { return VehicleWheelForceSolver.normalizeOrFallback(transform.basis.transformDirection(localAxis), fallback); }
    static normalizeSource(value) { const lengthSquared = value.lengthSquared(); return lengthSquared <= 0 ? PhysicsVector3.unitX : PhysicsVector3.divide(value, Math.sqrt(lengthSquared)); }
    static clamp(value, minimum, maximum) { return Math.max(minimum, Math.min(maximum, value)); }
    static isValidSuspensionCompression(value) { return Number.isFinite(value) && value <= 1; }
    static isFiniteNonNegative(value) { return Number.isFinite(value) && value >= 0; }
    /** @internal */
    static emptyOutput(index) {
        return new VehicleWheelForceOutput(index, false, false, 0, VehicleWheelMotionState.normal, VehicleWheelMotionState.normal, VehicleTyreState.intact, false, false, false, PhysicsVector3.zero, PhysicsVector3.zero, PhysicsVector3.zero, PhysicsVector3.zero, PhysicsVector3.zero, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, PhysicsVector3.zero, PhysicsVector3.zero);
    }
}
