import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsSurfaceCategory } from "../surfaces/physics-surface-config.js";
import { VehicleAuxiliaryWheelContact } from "./vehicle-auxiliary-config.js";
import { VehicleTyreState } from "./vehicle-physics-state.js";
export var VehicleHighSpeedSuspensionResultKind;
(function (VehicleHighSpeedSuspensionResultKind) {
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["noProcessedWheelContact"] = 0] = "noProcessedWheelContact";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["disabledByTuning"] = 1] = "disabledByTuning";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["damagedWheel"] = 2] = "damagedWheel";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["compressionDeltaBelowThreshold"] = 3] = "compressionDeltaBelowThreshold";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["sandSurface"] = 4] = "sandSurface";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["railTrackSurface"] = 5] = "railTrackSurface";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["zeroImpulse"] = 6] = "zeroImpulse";
    VehicleHighSpeedSuspensionResultKind[VehicleHighSpeedSuspensionResultKind["applied"] = 7] = "applied";
})(VehicleHighSpeedSuspensionResultKind || (VehicleHighSpeedSuspensionResultKind = {}));
export class VehicleHighSpeedWheelResult {
    wheelIndex = 0;
    kind = VehicleHighSpeedSuspensionResultKind.noProcessedWheelContact;
    contactPoint = PhysicsVector3.zero;
    contactNormal = PhysicsVector3.zero;
    surfaceId = 0;
    previousCompression = 0;
    previousRawLineFraction = 0;
    currentRawLineFraction = 0;
    compressionDelta = 0;
    contactDepth = 0;
    damageIntensity = 0;
    appliedDirection = PhysicsVector3.zero;
    linearVelocityDelta = PhysicsVector3.zero;
    angularVelocityDelta = PhysicsVector3.zero;
    get isCandidate() { return this.kind === VehicleHighSpeedSuspensionResultKind.zeroImpulse || this.kind === VehicleHighSpeedSuspensionResultKind.applied; }
    get applied() { return this.kind === VehicleHighSpeedSuspensionResultKind.applied; }
}
export class VehicleHighSpeedSuspensionFrame {
    damping = 0;
    wheels;
    candidateCount = 0;
    appliedCount = 0;
    maximumCompressionDelta = 0;
    maximumContactDepth = 0;
    maximumDamageIntensity = 0;
    constructor(wheelCount) {
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        this.wheels = new Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1)
            this.wheels[index] = new VehicleHighSpeedWheelResult();
    }
    /** @internal */ complete(damping) {
        this.damping = damping;
        this.candidateCount = 0;
        this.appliedCount = 0;
        this.maximumCompressionDelta = 0;
        this.maximumContactDepth = 0;
        this.maximumDamageIntensity = 0;
        for (let index = 0; index < this.wheels.length; index += 1) {
            const wheel = this.wheels[index];
            if (wheel.isCandidate)
                this.candidateCount += 1;
            if (wheel.applied)
                this.appliedCount += 1;
            this.maximumCompressionDelta = Math.max(this.maximumCompressionDelta, wheel.compressionDelta);
            this.maximumContactDepth = Math.max(this.maximumContactDepth, wheel.contactDepth);
            this.maximumDamageIntensity = Math.max(this.maximumDamageIntensity, wheel.damageIntensity);
        }
        this.maximumCompressionDelta = Math.max(0, this.maximumCompressionDelta);
    }
}
class SoftCollisionResult {
    applied;
    damageIntensity;
    appliedDirection;
    constructor(applied, damageIntensity, appliedDirection) {
        this.applied = applied;
        this.damageIntensity = damageIntensity;
        this.appliedDirection = appliedDirection;
    }
}
export class VehicleHighSpeedSuspensionSolver {
    static epsilon = 0.000001;
    constructor() { }
    static process(vehicle, contacts, result, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (result === null || result === undefined)
            throw new TypeError("result is required.");
        VehicleHighSpeedSuspensionSolver.validateInputs(vehicle, contacts, result, deltaSeconds);
        const config = vehicle.physics.highSpeedSuspension;
        config.validate();
        const history = vehicle.state.auxiliary.highSpeedSuspension;
        const damping = vehicle.physics.suspensionHighSpeedCompressionDamping;
        const hasProcessedWheel = VehicleHighSpeedSuspensionSolver.countContacts(contacts) > 0;
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            const wheel = vehicle.geometry.wheels[index];
            const wheelState = vehicle.state.wheels[index];
            if (wheel === undefined || wheelState === undefined)
                throw new TypeError("Wheel data cannot be null.");
            const previousCompression = history.getPreviousCompression(index);
            const springTension = 1 - wheel.suspensionSpringLength / wheel.suspensionLineLength;
            const previousRaw = VehicleHighSpeedSuspensionSolver.lerp(previousCompression, 1, springTension);
            const compressionNow = Math.min(1, previousRaw);
            const compressionDelta = (compressionNow - contact.rawLineFraction) * wheel.suspensionLineLength;
            const rejection = VehicleHighSpeedSuspensionSolver.getRejection(hasProcessedWheel, damping, wheelState.tyreState, compressionDelta, contact, config);
            if (rejection !== VehicleHighSpeedSuspensionResultKind.applied) {
                result.wheels[index] = VehicleHighSpeedSuspensionSolver.createRejected(contact, rejection, previousCompression, previousRaw, compressionDelta);
                continue;
            }
            const body = vehicle.state.body;
            const fallbackUp = body.transform.basis.transformDirection(vehicle.geometry.localUpAxis);
            const normal = VehicleHighSpeedSuspensionSolver.normalizeOrDefault(contact.contactNormal, fallbackUp);
            const contactDepth = VehicleHighSpeedSuspensionSolver.calculateContactDepth(normal, fallbackUp, PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond), body.transform.basis.transformDirection(vehicle.geometry.localForwardAxis), compressionDelta, damping, config);
            const linearBefore = body.linearVelocity;
            const angularBefore = body.angularVelocity;
            const soft = VehicleHighSpeedSuspensionSolver.applySoftCollision(vehicle, contact.contactPoint, normal, contactDepth, deltaSeconds, config);
            const wheelResult = new VehicleHighSpeedWheelResult();
            wheelResult.wheelIndex = index;
            wheelResult.kind = soft.applied ? VehicleHighSpeedSuspensionResultKind.applied : VehicleHighSpeedSuspensionResultKind.zeroImpulse;
            wheelResult.contactPoint = contact.contactPoint;
            wheelResult.contactNormal = normal;
            wheelResult.surfaceId = contact.surfaceId;
            wheelResult.previousCompression = previousCompression;
            wheelResult.previousRawLineFraction = previousRaw;
            wheelResult.currentRawLineFraction = contact.rawLineFraction;
            wheelResult.compressionDelta = compressionDelta;
            wheelResult.contactDepth = contactDepth;
            wheelResult.damageIntensity = soft.damageIntensity;
            wheelResult.appliedDirection = soft.appliedDirection;
            wheelResult.linearVelocityDelta = PhysicsVector3.subtract(body.linearVelocity, linearBefore);
            wheelResult.angularVelocityDelta = PhysicsVector3.subtract(body.angularVelocity, angularBefore);
            result.wheels[index] = wheelResult;
        }
        result.complete(damping);
        return result;
    }
    static calculateContactDepth(contactNormal, vehicleUp, linearVelocityPerReferenceStep, vehicleForward, compressionDelta, damping, config) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        PhysicsValidation.requireFinite(compressionDelta, "compressionDelta");
        PhysicsValidation.requireNonNegative(damping, "damping");
        const upAlignment = Math.abs(PhysicsVector3.dot(contactNormal, vehicleUp));
        const forwardSpeed = Math.min(Math.abs(PhysicsVector3.dot(linearVelocityPerReferenceStep, vehicleForward)), config.forwardSpeedDepthLimitPerReferenceStep);
        const depthDelta = Math.min(config.compressionDeltaDepthLimit, compressionDelta);
        return upAlignment * forwardSpeed * depthDelta * damping / config.forwardSpeedDepthLimitPerReferenceStep;
    }
    static applySoftCollision(vehicle, contactPoint, contactNormal, contactDepth, deltaSeconds, config) {
        PhysicsValidation.requireNonNegative(contactDepth, "contactDepth");
        const body = vehicle.state.body;
        const bodyConfig = vehicle.physics.body;
        const distanceToPoint = PhysicsVector3.subtract(contactPoint, body.transform.position);
        let moveDirection = VehicleHighSpeedSuspensionSolver.normalizeOrDefault(contactNormal, body.transform.basis.transformDirection(vehicle.geometry.localUpAxis));
        const transformedCenter = body.transform.basis.transformDirection(bodyConfig.centerOfMass);
        const lever = PhysicsVector3.subtract(distanceToPoint, transformedCenter);
        const pointSpeed = PhysicsVector3.add(PhysicsVector3.divide(PhysicsVector3.add(body.linearVelocity, body.frictionLinearVelocity), config.referenceStepsPerSecond), PhysicsVector3.cross(PhysicsVector3.divide(PhysicsVector3.add(body.angularVelocity, body.frictionAngularVelocity), config.referenceStepsPerSecond), lever));
        const speedDot = PhysicsVector3.dot(pointSpeed, moveDirection);
        const denominator = moveDirection.lengthSquared() / bodyConfig.angularMass + 1 / bodyConfig.mass;
        if (!PhysicsValidation.isFinite(denominator) || denominator <= VehicleHighSpeedSuspensionSolver.epsilon)
            throw new Error("Invalid soft-collision effective mass.");
        const collisionMass = 1 / denominator;
        const referenceTimeStep = deltaSeconds * config.referenceStepsPerSecond;
        let damageIntensity = contactDepth * referenceTimeStep * config.depthMultiplier * collisionMass * config.softCollisionImpulseScale;
        if (speedDot < 0)
            damageIntensity -= config.contactSpeedMultiplier * collisionMass * speedDot;
        const right = body.transform.basis.transformDirection(vehicle.geometry.localRightAxis);
        moveDirection = PhysicsVector3.subtract(moveDirection, PhysicsVector3.multiply(right, config.rightDirectionRemoval * PhysicsVector3.dot(moveDirection, right)));
        if (damageIntensity === 0)
            return new SoftCollisionResult(false, 0, moveDirection);
        vehicle.body.applyImpulseAtWorldPoint(PhysicsVector3.multiply(moveDirection, damageIntensity * config.referenceStepsPerSecond), contactPoint);
        return new SoftCollisionResult(true, Math.abs(damageIntensity), moveDirection);
    }
    static getRejection(processed, damping, tyre, delta, contact, config) {
        if (!processed)
            return VehicleHighSpeedSuspensionResultKind.noProcessedWheelContact;
        if (damping <= 0)
            return VehicleHighSpeedSuspensionResultKind.disabledByTuning;
        if (tyre !== VehicleTyreState.intact)
            return VehicleHighSpeedSuspensionResultKind.damagedWheel;
        if (delta <= config.compressionDeltaThreshold)
            return VehicleHighSpeedSuspensionResultKind.compressionDeltaBelowThreshold;
        if (contact.surfaceCategory === PhysicsSurfaceCategory.sand)
            return VehicleHighSpeedSuspensionResultKind.sandSurface;
        if (contact.isRailTrack)
            return VehicleHighSpeedSuspensionResultKind.railTrackSurface;
        return VehicleHighSpeedSuspensionResultKind.applied;
    }
    static createRejected(contact, kind, previous, raw, delta) {
        const result = new VehicleHighSpeedWheelResult();
        result.wheelIndex = contact.wheelIndex;
        result.kind = kind;
        result.contactPoint = contact.contactPoint;
        result.contactNormal = contact.contactNormal;
        result.surfaceId = contact.surfaceId;
        result.previousCompression = previous;
        result.previousRawLineFraction = raw;
        result.currentRawLineFraction = contact.rawLineFraction;
        result.compressionDelta = delta;
        return result;
    }
    static countContacts(contacts) { let count = 0; for (let index = 0; index < contacts.length; index += 1)
        if (contacts[index].hasContact)
            count += 1; return count; }
    static validateInputs(vehicle, contacts, result, delta) {
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (contacts.length !== vehicle.state.wheels.length || contacts.length !== vehicle.geometry.wheels.length || contacts.length !== result.wheels.length)
            throw new RangeError("High-speed suspension wheel counts do not match.");
        PhysicsValidation.requireNonNegative(delta, "deltaSeconds");
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            const wheel = vehicle.geometry.wheels[index];
            if (contact === undefined || wheel === undefined)
                throw new TypeError("Wheel data cannot be null.");
            contact.validate(index);
            if (wheel.index !== index)
                throw new RangeError("Vehicle wheels are not in canonical order.");
        }
    }
    static normalizeOrDefault(value, fallback) { if (value.lengthSquared() > VehicleHighSpeedSuspensionSolver.epsilon)
        return PhysicsVector3.normalize(value); if (fallback.lengthSquared() > VehicleHighSpeedSuspensionSolver.epsilon)
        return PhysicsVector3.normalize(fallback); return PhysicsVector3.unitY; }
    static lerp(start, end, amount) { return start + (end - start) * amount; }
}
