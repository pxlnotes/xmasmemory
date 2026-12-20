import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyAxisLocks, RigidBodyState } from "../rigid-bodies/rigid-body-config.js";
import { VehicleAuxiliaryWheelContact } from "./vehicle-auxiliary-config.js";
import { VehicleAirborneState } from "./vehicle-auxiliary-state.js";
export class VehicleAirborneFrame {
    isAirborne;
    justBecameAirborne;
    justRestoredWheelContact;
    currentWheelContacts;
    supportedWheelContacts;
    verticalSpeed;
    controlApplied;
    constructor(isAirborne, justBecameAirborne, justRestoredWheelContact, currentWheelContacts, supportedWheelContacts, verticalSpeed, controlApplied) {
        this.isAirborne = isAirborne;
        this.justBecameAirborne = justBecameAirborne;
        this.justRestoredWheelContact = justRestoredWheelContact;
        this.currentWheelContacts = currentWheelContacts;
        this.supportedWheelContacts = supportedWheelContacts;
        this.verticalSpeed = verticalSpeed;
        this.controlApplied = controlApplied;
    }
    /** @internal */ validate(wheelCount) {
        if (this.currentWheelContacts < 0 || this.currentWheelContacts > wheelCount)
            throw new RangeError("currentWheelContacts is invalid.");
        if (this.supportedWheelContacts < 0 || this.supportedWheelContacts > wheelCount)
            throw new RangeError("supportedWheelContacts is invalid.");
        PhysicsValidation.requireFinite(this.verticalSpeed, "verticalSpeed");
    }
}
export class VehicleAirborneControlInput {
    steering;
    verticalSteering;
    accelerating;
    handbrake;
    yawApplicationPoint;
    pitchApplicationPoint;
    constructor(steering, verticalSteering, accelerating, handbrake, yawApplicationPoint, pitchApplicationPoint) {
        this.steering = steering;
        this.verticalSteering = verticalSteering;
        this.accelerating = accelerating;
        this.handbrake = handbrake;
        this.yawApplicationPoint = yawApplicationPoint;
        this.pitchApplicationPoint = pitchApplicationPoint;
    }
    validate() {
        PhysicsValidation.requireSignedUnit(this.steering, "steering");
        PhysicsValidation.requireSignedUnit(this.verticalSteering, "verticalSteering");
        if (!this.yawApplicationPoint.isFinite)
            throw new RangeError("yawApplicationPoint is invalid.");
        if (!this.pitchApplicationPoint.isFinite)
            throw new RangeError("pitchApplicationPoint is invalid.");
    }
}
export class VehicleAirborneSolver {
    constructor() { }
    static countCurrentWheelContacts(contacts) {
        VehicleAirborneSolver.validateContacts(contacts);
        let count = 0;
        for (let index = 0; index < contacts.length; index += 1)
            if (contacts[index].compression < 1)
                count += 1;
        return count;
    }
    static isAirborne(body, contacts, suppressMotion, submerged) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        VehicleAirborneSolver.validateContacts(contacts);
        if (suppressMotion)
            return true;
        if (submerged)
            return false;
        return VehicleAirborneSolver.countCurrentWheelContacts(contacts) === 0 && !body.linearVelocity.equals(PhysicsVector3.zero);
    }
    static initialize(state, body, contacts, supportedWheelContacts, worldUp, suppressMotion, submerged) {
        VehicleAirborneSolver.validateStateInputs(state, body, contacts, supportedWheelContacts, worldUp);
        const currentContacts = VehicleAirborneSolver.countCurrentWheelContacts(contacts);
        const airborne = VehicleAirborneSolver.isAirborne(body, contacts, suppressMotion, submerged);
        const frame = new VehicleAirborneFrame(airborne, false, false, currentContacts, supportedWheelContacts, PhysicsVector3.dot(body.linearVelocity, worldUp), false);
        state.initialized = true;
        state.previousIsAirborne = airborne;
        state.previousCurrentWheelContacts = currentContacts;
        state.current = frame;
        return frame;
    }
    static advance(state, body, contacts, supportedWheelContacts, worldUp, suppressMotion, submerged, controlApplied) {
        VehicleAirborneSolver.validateStateInputs(state, body, contacts, supportedWheelContacts, worldUp);
        const currentContacts = VehicleAirborneSolver.countCurrentWheelContacts(contacts);
        const airborne = VehicleAirborneSolver.isAirborne(body, contacts, suppressMotion, submerged);
        const frame = new VehicleAirborneFrame(airborne, state.initialized && !state.previousIsAirborne && airborne, state.initialized && state.previousCurrentWheelContacts === 0 && currentContacts > 0, currentContacts, supportedWheelContacts, PhysicsVector3.dot(body.linearVelocity, worldUp), controlApplied);
        state.initialized = true;
        state.previousIsAirborne = airborne;
        state.previousCurrentWheelContacts = currentContacts;
        state.current = frame;
        return frame;
    }
    static applyPlayerControl(vehicle, input, previousSupportedWheelContacts, skillMultiplier, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        input.validate();
        if (!Number.isInteger(previousSupportedWheelContacts) || previousSupportedWheelContacts < 0 || previousSupportedWheelContacts > vehicle.state.wheels.length)
            throw new RangeError("previousSupportedWheelContacts is invalid.");
        PhysicsValidation.requireNonNegative(skillMultiplier, "skillMultiplier");
        PhysicsValidation.requireNonNegative(deltaSeconds, "deltaSeconds");
        const config = vehicle.physics.airborne;
        config.validate();
        if (previousSupportedWheelContacts !== 0)
            return false;
        const body = vehicle.state.body;
        const basis = body.transform.basis;
        const right = basis.transformDirection(vehicle.geometry.localRightAxis);
        const forward = basis.transformDirection(vehicle.geometry.localForwardAxis);
        const up = basis.transformDirection(vehicle.geometry.localUpAxis);
        const referenceTimeStep = deltaSeconds * config.referenceStepsPerSecond;
        const angularSpeedLimit = config.angularSpeedLimitPerReferenceStep * config.referenceStepsPerSecond;
        let weight = config.weightMultiplier * skillMultiplier;
        weight *= Math.min(1, config.angularMassWeightLimit / vehicle.physics.body.angularMass) * vehicle.physics.body.angularMass;
        let applied = false;
        if (input.handbrake) {
            const turnUp = PhysicsVector3.dot(body.angularVelocity, up);
            if (VehicleAirborneSolver.canApplyTurn(turnUp, input.steering, angularSpeedLimit)) {
                VehicleAirborneSolver.applyReferenceTurnImpulse(vehicle, PhysicsVector3.multiply(right, input.steering * weight * referenceTimeStep), input.yawApplicationPoint, config.referenceStepsPerSecond);
                applied = true;
            }
        }
        else if (!input.accelerating) {
            const turnForward = PhysicsVector3.dot(body.angularVelocity, forward);
            if (VehicleAirborneSolver.canApplyTurn(turnForward, input.steering, angularSpeedLimit)) {
                VehicleAirborneSolver.applyReferenceTurnImpulse(vehicle, PhysicsVector3.multiply(right, input.steering * weight * referenceTimeStep), input.pitchApplicationPoint, config.referenceStepsPerSecond);
                applied = true;
            }
        }
        if (!input.accelerating) {
            const turnRight = PhysicsVector3.dot(body.angularVelocity, right);
            if (VehicleAirborneSolver.canApplyTurn(turnRight, input.verticalSteering, angularSpeedLimit)) {
                VehicleAirborneSolver.applyReferenceTurnImpulse(vehicle, PhysicsVector3.multiply(up, input.verticalSteering * weight * referenceTimeStep), input.yawApplicationPoint, config.referenceStepsPerSecond);
                applied = true;
            }
        }
        return applied;
    }
    static applyReferenceTurnImpulse(vehicle, force, point, rate) {
        const body = vehicle.state.body;
        const config = vehicle.physics.body;
        if ((config.axisLocks & RigidBodyAxisLocks.allAngular) === RigidBodyAxisLocks.allAngular)
            return;
        const center = body.transform.basis.transformDirection(config.centerOfMass);
        const angularDelta = PhysicsVector3.multiply(PhysicsVector3.divide(PhysicsVector3.cross(PhysicsVector3.subtract(point, center), force), config.angularMass), rate);
        body.angularVelocity = PhysicsVector3.add(body.angularVelocity, angularDelta);
        vehicle.body.wake();
    }
    static canApplyTurn(speed, steering, limit) { return speed < limit && steering < 0 || speed > -limit && steering > 0; }
    static validateStateInputs(state, body, contacts, supported, up) {
        if (state === null || state === undefined)
            throw new TypeError("state is required.");
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        VehicleAirborneSolver.validateContacts(contacts);
        if (!Number.isInteger(supported) || supported < 0 || supported > contacts.length)
            throw new RangeError("supportedWheelContacts is invalid.");
        if (!up.isFinite || up.lengthSquared() <= 0.0000001)
            throw new RangeError("worldUp is invalid.");
    }
    static validateContacts(contacts) {
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            if (contact === undefined || contact === null)
                throw new TypeError("Contact entries cannot be null.");
            contact.validate(index);
        }
    }
}
