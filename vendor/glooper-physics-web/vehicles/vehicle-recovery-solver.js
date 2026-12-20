import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehicleAuxiliaryWheelContact, VehicleOperationalStatus } from "./vehicle-auxiliary-config.js";
export var VehicleLowSpeedRestResultKind;
(function (VehicleLowSpeedRestResultKind) {
    VehicleLowSpeedRestResultKind[VehicleLowSpeedRestResultKind["notApplicableStatus"] = 0] = "notApplicableStatus";
    VehicleLowSpeedRestResultKind[VehicleLowSpeedRestResultKind["physicsActive"] = 1] = "physicsActive";
    VehicleLowSpeedRestResultKind[VehicleLowSpeedRestResultKind["countingDown"] = 2] = "countingDown";
    VehicleLowSpeedRestResultKind[VehicleLowSpeedRestResultKind["speedReset"] = 3] = "speedReset";
    VehicleLowSpeedRestResultKind[VehicleLowSpeedRestResultKind["forcedPhysicsException"] = 4] = "forcedPhysicsException";
})(VehicleLowSpeedRestResultKind || (VehicleLowSpeedRestResultKind = {}));
export var VehicleRollRecoveryResultKind;
(function (VehicleRollRecoveryResultKind) {
    VehicleRollRecoveryResultKind[VehicleRollRecoveryResultKind["aboveSpeedThreshold"] = 0] = "aboveSpeedThreshold";
    VehicleRollRecoveryResultKind[VehicleRollRecoveryResultKind["noSideContactPattern"] = 1] = "noSideContactPattern";
    VehicleRollRecoveryResultKind[VehicleRollRecoveryResultKind["orientationBlocked"] = 2] = "orientationBlocked";
    VehicleRollRecoveryResultKind[VehicleRollRecoveryResultKind["applied"] = 3] = "applied";
})(VehicleRollRecoveryResultKind || (VehicleRollRecoveryResultKind = {}));
export class VehicleLowSpeedRestInput {
    status;
    vehicleCollisionProcessed;
    previousRearRightCompression;
    movingSpeedPerReferenceStep;
    damageIntensity;
    damageEntityIsCharacter;
    submerged;
    cameraIsNear;
    isSpecialVehicle;
    damageEntityIsVehicle;
    forcePhysicsExecution;
    constructor(status, vehicleCollisionProcessed, previousRearRightCompression, movingSpeedPerReferenceStep, damageIntensity, damageEntityIsCharacter, submerged, cameraIsNear, isSpecialVehicle, damageEntityIsVehicle, forcePhysicsExecution) {
        this.status = status;
        this.vehicleCollisionProcessed = vehicleCollisionProcessed;
        this.previousRearRightCompression = previousRearRightCompression;
        this.movingSpeedPerReferenceStep = movingSpeedPerReferenceStep;
        this.damageIntensity = damageIntensity;
        this.damageEntityIsCharacter = damageEntityIsCharacter;
        this.submerged = submerged;
        this.cameraIsNear = cameraIsNear;
        this.isSpecialVehicle = isSpecialVehicle;
        this.damageEntityIsVehicle = damageEntityIsVehicle;
        this.forcePhysicsExecution = forcePhysicsExecution;
    }
    validate() {
        if (!Number.isInteger(this.status) || this.status < 0 || this.status > 3)
            throw new RangeError("status is invalid.");
        PhysicsValidation.requireFinite(this.previousRearRightCompression, "previousRearRightCompression");
        PhysicsValidation.requireNonNegative(this.movingSpeedPerReferenceStep, "movingSpeedPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.damageIntensity, "damageIntensity");
    }
}
export class VehicleLowSpeedRestResult {
    status;
    kind;
    isVehicleIdle;
    resetCandidate;
    skipPhysics;
    restCounter;
    forceLimit;
    torqueLimit;
    movingSpeedLimit;
    constructor(status, kind, isVehicleIdle, resetCandidate, skipPhysics, restCounter, forceLimit, torqueLimit, movingSpeedLimit) {
        this.status = status;
        this.kind = kind;
        this.isVehicleIdle = isVehicleIdle;
        this.resetCandidate = resetCandidate;
        this.skipPhysics = skipPhysics;
        this.restCounter = restCounter;
        this.forceLimit = forceLimit;
        this.torqueLimit = torqueLimit;
        this.movingSpeedLimit = movingSpeedLimit;
    }
}
export class VehicleRollRecoveryResult {
    status;
    kind;
    forwardSpeed;
    speedThreshold;
    rollForce;
    direction;
    orientationDot;
    worldRight;
    linearVelocityDelta;
    angularVelocityDelta;
    constructor(status, kind, forwardSpeed, speedThreshold, rollForce, direction, orientationDot, worldRight, linearVelocityDelta, angularVelocityDelta) {
        this.status = status;
        this.kind = kind;
        this.forwardSpeed = forwardSpeed;
        this.speedThreshold = speedThreshold;
        this.rollForce = rollForce;
        this.direction = direction;
        this.orientationDot = orientationDot;
        this.worldRight = worldRight;
        this.linearVelocityDelta = linearVelocityDelta;
        this.angularVelocityDelta = angularVelocityDelta;
    }
    get applied() { return this.kind === VehicleRollRecoveryResultKind.applied; }
}
export class VehicleRecoverySolver {
    constructor() { }
    static processLowSpeedRest(vehicle, input, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        input.validate();
        PhysicsValidation.requireNonNegative(deltaSeconds, "deltaSeconds");
        const config = vehicle.physics.recovery;
        config.validate();
        const recovery = vehicle.state.auxiliary.recovery;
        if (input.status !== VehicleOperationalStatus.abandoned && input.status !== VehicleOperationalStatus.wrecked) {
            return new VehicleLowSpeedRestResult(input.status, VehicleLowSpeedRestResultKind.notApplicableStatus, false, false, false, recovery.restCounter, 0, 0, 0);
        }
        const body = vehicle.state.body;
        const linearPerStep = PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond);
        const angularPerStep = PhysicsVector3.divide(body.angularVelocity, config.referenceStepsPerSecond);
        const isVehicleIdle = !input.vehicleCollisionProcessed && linearPerStep.equals(PhysicsVector3.zero) && input.previousRearRightCompression !== 1;
        let forceLimit = config.abandonedForceLimitPerReferenceStep;
        let torqueLimit = config.abandonedTorqueLimitPerReferenceStep;
        let movingSpeedLimit = config.abandonedMovingSpeedLimitPerReferenceStep;
        if (input.isSpecialVehicle) {
            forceLimit = input.damageIntensity > 0 && input.damageEntityIsVehicle ? config.abandonedForceLimitPerReferenceStep : config.specialVehicleForceLimitPerReferenceStep;
            torqueLimit = config.specialVehicleTorqueLimitPerReferenceStep;
            movingSpeedLimit = config.specialVehicleMovingSpeedLimitPerReferenceStep;
        }
        else if (input.status === VehicleOperationalStatus.wrecked) {
            forceLimit = config.wreckedForceLimitPerReferenceStep;
            torqueLimit = config.wreckedTorqueLimitPerReferenceStep;
            movingSpeedLimit = config.wreckedMovingSpeedLimitPerReferenceStep;
        }
        recovery.smoothedLinearVelocityPerReferenceStep = PhysicsVector3.multiply(PhysicsVector3.add(recovery.smoothedLinearVelocityPerReferenceStep, linearPerStep), 0.5);
        recovery.smoothedAngularVelocityPerReferenceStep = PhysicsVector3.multiply(PhysicsVector3.add(recovery.smoothedAngularVelocityPerReferenceStep, angularPerStep), 0.5);
        const referenceTimeStep = deltaSeconds * config.referenceStepsPerSecond;
        const scaledForceLimit = forceLimit * referenceTimeStep;
        const scaledTorqueLimit = torqueLimit * referenceTimeStep;
        const resetCandidate = recovery.smoothedLinearVelocityPerReferenceStep.lengthSquared() <= scaledForceLimit ** 2 &&
            recovery.smoothedAngularVelocityPerReferenceStep.lengthSquared() <= scaledTorqueLimit ** 2 &&
            input.movingSpeedPerReferenceStep < movingSpeedLimit && !(input.damageIntensity > 0 && input.damageEntityIsCharacter) &&
            !(input.submerged && input.cameraIsNear);
        let skipPhysics = false;
        let kind;
        if (!resetCandidate && !isVehicleIdle) {
            recovery.restCounter = 0;
            kind = VehicleLowSpeedRestResultKind.physicsActive;
        }
        else {
            recovery.restCounter += 1;
            if (recovery.restCounter > config.restFrameLimit || isVehicleIdle) {
                if (!isVehicleIdle || recovery.restCounter > config.restFrameLimit)
                    recovery.restCounter = config.restFrameLimit;
                body.linearVelocity = PhysicsVector3.zero;
                body.angularVelocity = PhysicsVector3.zero;
                skipPhysics = true;
                kind = VehicleLowSpeedRestResultKind.speedReset;
            }
            else
                kind = VehicleLowSpeedRestResultKind.countingDown;
        }
        if (input.forcePhysicsExecution) {
            recovery.restCounter = 0;
            skipPhysics = false;
            kind = VehicleLowSpeedRestResultKind.forcedPhysicsException;
        }
        return new VehicleLowSpeedRestResult(input.status, kind, isVehicleIdle, resetCandidate, skipPhysics, recovery.restCounter, scaledForceLimit, scaledTorqueLimit, movingSpeedLimit);
    }
    static applyRollOnToWheels(vehicle, contacts, status) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (!Number.isInteger(status) || status < 0 || status > 3)
            throw new RangeError("status is invalid.");
        VehicleRecoverySolver.validateContacts(vehicle, contacts);
        const config = vehicle.physics.recovery;
        config.validate();
        const body = vehicle.state.body;
        const basis = body.transform.basis;
        const forward = basis.transformDirection(vehicle.geometry.localForwardAxis);
        const right = basis.transformDirection(vehicle.geometry.localRightAxis);
        const up = basis.transformDirection(vehicle.geometry.localUpAxis);
        const forwardSpeed = Math.abs(PhysicsVector3.dot(PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond), forward));
        const controlled = status === VehicleOperationalStatus.playerControlled || status === VehicleOperationalStatus.remoteControlled;
        const speedThreshold = controlled ? config.playerRollSpeedThresholdPerReferenceStep : config.playerRollSpeedThresholdPerReferenceStep * 2;
        const rollForce = controlled ? config.rollForcePerReferenceStep : config.rollForcePerReferenceStep * 2;
        if (forwardSpeed >= speedThreshold)
            return VehicleRecoverySolver.rollResult(status, VehicleRollRecoveryResultKind.aboveSpeedThreshold, forwardSpeed, speedThreshold, rollForce);
        let direction = 0;
        const frontLeft = contacts[0].compression;
        const rearLeft = contacts[1].compression;
        const frontRight = contacts[2].compression;
        const rearRight = contacts[3].compression;
        if (frontLeft === 1 && rearLeft === 1 && (frontRight < 1 || rearRight < 1))
            direction = 1;
        else if (frontRight === 1 && rearRight === 1 && (frontLeft < 1 || rearLeft < 1))
            direction = -1;
        if (direction === 0)
            return VehicleRecoverySolver.rollResult(status, VehicleRollRecoveryResultKind.noSideContactPattern, forwardSpeed, speedThreshold, rollForce);
        const worldRight = PhysicsVector3.cross(up, forward);
        const orientationDot = Math.abs(PhysicsVector3.dot(worldRight, right));
        if (orientationDot >= config.rollOrientationDotLimit)
            return VehicleRecoverySolver.rollResult(status, VehicleRollRecoveryResultKind.orientationBlocked, forwardSpeed, speedThreshold, rollForce, direction, orientationDot, worldRight);
        const linearBefore = body.linearVelocity;
        const angularBefore = body.angularVelocity;
        const bodyConfig = vehicle.physics.body;
        const turnForce = PhysicsVector3.multiply(up, direction * rollForce * bodyConfig.angularMass);
        const turnPoint = PhysicsVector3.multiply(right, vehicle.geometry.boundsCenter.x + vehicle.geometry.boundsHalfExtents.x);
        const center = basis.transformDirection(bodyConfig.centerOfMass);
        const angularDelta = PhysicsVector3.multiply(PhysicsVector3.divide(PhysicsVector3.cross(PhysicsVector3.subtract(turnPoint, center), turnForce), bodyConfig.angularMass), config.referenceStepsPerSecond);
        body.angularVelocity = PhysicsVector3.add(body.angularVelocity, angularDelta);
        vehicle.body.applyImpulse(PhysicsVector3.multiply(worldRight, -rollForce * bodyConfig.mass * direction * config.referenceStepsPerSecond));
        vehicle.body.wake();
        return VehicleRecoverySolver.rollResult(status, VehicleRollRecoveryResultKind.applied, forwardSpeed, speedThreshold, rollForce, direction, orientationDot, worldRight, PhysicsVector3.subtract(body.linearVelocity, linearBefore), PhysicsVector3.subtract(body.angularVelocity, angularBefore));
    }
    static rollResult(status, kind, speed, threshold, force, direction = 0, orientationDot = 0, worldRight = PhysicsVector3.zero, linear = PhysicsVector3.zero, angular = PhysicsVector3.zero) { return new VehicleRollRecoveryResult(status, kind, speed, threshold, force, direction, orientationDot, worldRight, linear, angular); }
    static validateContacts(vehicle, contacts) {
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (contacts.length !== 4 || contacts.length !== vehicle.state.wheels.length)
            throw new RangeError("Roll recovery requires four canonical wheel contacts.");
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            if (contact === undefined)
                throw new TypeError("Contact entry cannot be null.");
            contact.validate(index);
        }
    }
}
