import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { DynamicVehicle } from "./dynamic-vehicle.js";
import { VehicleWheelPosition } from "./vehicle-geometry-config.js";
import { VehicleSuspensionSample } from "./vehicle-suspension-sampler.js";
export class VehicleSuspensionWheelResponse {
    wheelIndex;
    applied;
    contactPoint;
    contactNormal;
    dampingDirection;
    springImpulse;
    dampingImpulse;
    constructor(wheelIndex, applied, contactPoint, contactNormal, dampingDirection, springImpulse, dampingImpulse) {
        this.wheelIndex = wheelIndex;
        this.applied = applied;
        this.contactPoint = contactPoint;
        this.contactNormal = contactNormal;
        this.dampingDirection = dampingDirection;
        this.springImpulse = springImpulse;
        this.dampingImpulse = dampingImpulse;
    }
    get totalImpulse() {
        return PhysicsVector3.add(PhysicsVector3.multiply(this.contactNormal, this.springImpulse), PhysicsVector3.multiply(this.dampingDirection, this.dampingImpulse));
    }
}
export class VehicleSuspensionResponseStepResult {
    appliedWheelCount;
    linearVelocity;
    angularVelocity;
    constructor(appliedWheelCount, linearVelocity, angularVelocity) {
        this.appliedWheelCount = appliedWheelCount;
        this.linearVelocity = linearVelocity;
        this.angularVelocity = angularVelocity;
    }
}
export class VehicleSuspensionResponseSolver {
    static epsilon = 0.000001;
    dampingDirections;
    frozenContactSpeeds;
    adjustedContactNormals;
    springImpulses;
    constructor(wheelCount) {
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        this.dampingDirections = new Array(wheelCount);
        this.frozenContactSpeeds = new Array(wheelCount);
        this.adjustedContactNormals = new Array(wheelCount);
        this.springImpulses = new Float32Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1) {
            this.dampingDirections[index] = PhysicsVector3.zero;
            this.frozenContactSpeeds[index] = PhysicsVector3.zero;
            this.adjustedContactNormals[index] = PhysicsVector3.zero;
        }
    }
    get wheelCount() { return this.dampingDirections.length; }
    resolve(vehicle, samples, responses, deltaSeconds, worldUp, useDoubleMassResponse = false, counterpartPointVelocities = null) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (samples === null || samples === undefined)
            throw new TypeError("samples is required.");
        if (responses === null || responses === undefined)
            throw new TypeError("responses is required.");
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        if (samples.length !== this.wheelCount || responses.length !== this.wheelCount ||
            vehicle.geometry.wheels.length !== this.wheelCount) {
            throw new RangeError("Suspension solver arrays must match the configured wheel count.");
        }
        if (counterpartPointVelocities !== null && counterpartPointVelocities.length !== this.wheelCount) {
            throw new RangeError("Counterpart velocity count must match the configured wheel count.");
        }
        if (!worldUp.isFinite || worldUp.lengthSquared() <= VehicleSuspensionResponseSolver.epsilon ** 2) {
            throw new RangeError("worldUp is invalid.");
        }
        const config = vehicle.physics.suspensionResponse;
        config.validate();
        worldUp = PhysicsVector3.normalize(worldUp);
        const body = vehicle.body;
        const geometry = vehicle.geometry;
        const vehicleUp = VehicleSuspensionResponseSolver.normalizeOrFallback(body.state.transform.basis.transformDirection(geometry.localUpAxis), worldUp);
        const referenceRate = config.referenceStepsPerSecond;
        const referenceTimeStep = Math.min(deltaSeconds * referenceRate, config.maximumReferenceTimeStep);
        let appliedWheelCount = 0;
        for (let index = 0; index < this.wheelCount; index += 1) {
            const sample = samples[index];
            if (sample === undefined)
                throw new TypeError("Suspension sample entries cannot be null.");
            responses[index] = new VehicleSuspensionWheelResponse(index, false, PhysicsVector3.zero, PhysicsVector3.zero, PhysicsVector3.zero, 0, 0);
            this.dampingDirections[index] = PhysicsVector3.negate(vehicleUp);
            this.frozenContactSpeeds[index] = PhysicsVector3.zero;
            this.adjustedContactNormals[index] = vehicleUp;
            this.springImpulses[index] = 0;
            if (!sample.hasContact || sample.compression >= 1)
                continue;
            const wheel = geometry.wheels[index];
            if (wheel === undefined)
                throw new TypeError("Wheel entry cannot be null.");
            let normal = VehicleSuspensionResponseSolver.normalizeOrFallback(sample.contactNormal, vehicleUp);
            if (PhysicsVector3.dot(PhysicsVector3.negate(vehicleUp), normal) > 0)
                normal = PhysicsVector3.negate(normal);
            const suspensionBias = VehicleSuspensionResponseSolver.isRearWheel(wheel.position)
                ? 1 - vehicle.physics.suspensionFrontRearBias : vehicle.physics.suspensionFrontRearBias;
            let sourceImpulse = Math.max(0, 1 - sample.compression) * referenceTimeStep *
                body.config.mass * vehicle.physics.suspensionForce * suspensionBias * config.springImpulseScale;
            if (useDoubleMassResponse)
                sourceImpulse *= config.doubleMassSpringScale;
            const impulse = sourceImpulse * referenceRate;
            body.applyImpulseAtWorldPoint(PhysicsVector3.multiply(normal, impulse), sample.contactPoint);
            this.springImpulses[index] = impulse;
            this.adjustedContactNormals[index] = normal;
            appliedWheelCount += 1;
        }
        for (let index = 0; index < this.wheelCount; index += 1) {
            const sample = samples[index];
            if (!sample.hasContact || sample.compression >= 1)
                continue;
            let contactSpeed = body.getVelocityAtWorldPoint(sample.contactPoint);
            if (counterpartPointVelocities !== null) {
                contactSpeed = PhysicsVector3.subtract(contactSpeed, counterpartPointVelocities[index]);
            }
            this.frozenContactSpeeds[index] = PhysicsVector3.divide(contactSpeed, referenceRate);
            if (PhysicsVector3.dot(this.adjustedContactNormals[index], worldUp) > config.contactNormalDampingThreshold) {
                this.dampingDirections[index] = PhysicsVector3.negate(this.adjustedContactNormals[index]);
            }
        }
        for (let index = 0; index < this.wheelCount; index += 1) {
            const sample = samples[index];
            const adjustedNormal = this.adjustedContactNormals[index];
            const dampingDirection = this.dampingDirections[index];
            if (!sample.hasContact || sample.compression >= 1) {
                responses[index] = new VehicleSuspensionWheelResponse(index, false, sample.contactPoint, adjustedNormal, dampingDirection, 0, 0);
                continue;
            }
            const frozenSpeedDot = PhysicsVector3.dot(this.frozenContactSpeeds[index], dampingDirection);
            const currentSpeedDot = PhysicsVector3.dot(PhysicsVector3.divide(body.getVelocityAtWorldPoint(sample.contactPoint), referenceRate), dampingDirection);
            let dampingTimeStep = Math.min(referenceTimeStep * vehicle.physics.suspensionDamping, config.dampingLimitPerReferenceStep);
            if (useDoubleMassResponse)
                dampingTimeStep *= config.doubleMassDampingScale;
            dampingTimeStep = VehicleSuspensionResponseSolver.clamp(dampingTimeStep, -config.dampingLimitPerReferenceStep, config.dampingLimitPerReferenceStep);
            let dampingSpeed = -(dampingTimeStep * frozenSpeedDot);
            if (dampingSpeed > 0 && dampingSpeed + currentSpeedDot > 0) {
                dampingSpeed = currentSpeedDot >= 0 ? 0 : -currentSpeedDot;
            }
            else if (dampingSpeed < 0 && dampingSpeed + currentSpeedDot < 0) {
                dampingSpeed = currentSpeedDot <= 0 ? 0 : -currentSpeedDot;
            }
            const distance = PhysicsVector3.subtract(sample.contactPoint, body.worldCenterOfMass);
            const crossMagnitudeSquared = PhysicsVector3.cross(distance, dampingDirection).lengthSquared();
            const effectiveMass = 1 / (crossMagnitudeSquared / body.config.angularMass + 1 / body.config.mass);
            let sourceDampingImpulse = effectiveMass * dampingSpeed;
            const positiveLimit = Math.abs(this.springImpulses[index] / referenceRate) * config.dampingLimitOfSpringImpulse;
            if (sourceDampingImpulse > positiveLimit)
                sourceDampingImpulse = positiveLimit;
            const dampingImpulse = sourceDampingImpulse * referenceRate;
            body.applyImpulseAtWorldPoint(PhysicsVector3.multiply(dampingDirection, dampingImpulse), sample.contactPoint);
            responses[index] = new VehicleSuspensionWheelResponse(index, true, sample.contactPoint, adjustedNormal, dampingDirection, this.springImpulses[index], dampingImpulse);
        }
        return new VehicleSuspensionResponseStepResult(appliedWheelCount, body.state.linearVelocity, body.state.angularVelocity);
    }
    static isRearWheel(position) {
        return position === VehicleWheelPosition.rearLeft || position === VehicleWheelPosition.rearRight;
    }
    static normalizeOrFallback(value, fallback) {
        return value.lengthSquared() > VehicleSuspensionResponseSolver.epsilon ** 2 ? PhysicsVector3.normalize(value) : fallback;
    }
    static clamp(value, minimum, maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }
}
