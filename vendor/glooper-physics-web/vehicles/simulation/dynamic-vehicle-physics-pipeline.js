import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { PhysicsSimulationStepResult } from "../../collision/physics-contact.js";
import { PhysicsSurfaceCategory, PhysicsSurfaceConfig } from "../../surfaces/physics-surface-config.js";
import { RigidBodyState } from "../../rigid-bodies/rigid-body-config.js";
import { RigidBodyControlInput, RigidBodyControlSolver } from "../../rigid-bodies/rigid-body-control-solver.js";
import { DynamicVehicleRuntime, DynamicVehicleRuntimeStage } from "../dynamic-vehicle-runtime.js";
import { VehiclePhysicsConfig } from "../vehicle-physics-config.js";
import { VehicleTyreState } from "../vehicle-physics-state.js";
import { VehicleControlInput } from "../vehicle-control-input.js";
import { VehicleTransmissionInput, VehicleTransmissionOutput, VehicleTransmissionSolver } from "../vehicle-transmission-solver.js";
import { VehicleSimulationStepResult } from "../vehicle-physics-solver.js";
import { VehicleSuspensionSample, VehicleSuspensionSampler } from "../vehicle-suspension-sampler.js";
import { VehicleWheelForceContactSample, VehicleWheelForceControlInput, VehicleWheelForceFrame } from "../vehicle-wheel-force-solver.js";
import { VehicleAirborneControlInput, VehicleAirborneSolver } from "../vehicle-airborne-solver.js";
import { VehicleAuxiliaryWheelContact, VehicleOperationalStatus } from "../vehicle-auxiliary-config.js";
import { VehicleHighSpeedSuspensionFrame, VehicleHighSpeedSuspensionSolver } from "../vehicle-high-speed-suspension-solver.js";
import { VehicleRecoverySolver, VehicleLowSpeedRestInput } from "../vehicle-recovery-solver.js";
import { VehicleSuspensionWheelResponse } from "../vehicle-suspension-response-solver.js";
import { VehicleSurfaceResistanceSolver } from "../vehicle-surface-resistance-solver.js";
import { RigidBodyStaticCollisionStepInput, RigidBodyStaticCollisionStepResult } from "../rigid-body-static-collision-step.js";
import { DynamicVehicleSimulation } from "./dynamic-vehicle-simulation.js";
export class DynamicVehiclePhysicsPipeline {
    runtime;
    staticWorld;
    surfaces;
    simulation = new DynamicVehicleSimulation();
    suspensionSamples;
    suspensionResponses;
    counterpartPointVelocities;
    auxiliaryContacts;
    wheelForceContacts;
    highSpeedFrame;
    input = new VehicleControlInput(0, 0, 0, false);
    activeDeltaSeconds = 0;
    currentContactCount = 0;
    drivenWheelsOnGround = 0;
    playerAirControlApplied = false;
    lastBodyCollisionResult = null;
    lastTransmissionOutput = null;
    lastWheelForceFrame = null;
    lastStepResult = null;
    constructor(bodyId, physics, geometry, initialBodyState, staticWorld, surfaces) {
        if (staticWorld === null || staticWorld === undefined)
            throw new TypeError("staticWorld is required.");
        this.staticWorld = staticWorld;
        this.surfaces = createSurfaceTable(surfaces);
        this.runtime = new DynamicVehicleRuntime(bodyId, physics, geometry, initialBodyState);
        const wheelCount = geometry.wheels.length;
        if (wheelCount !== 4)
            throw new RangeError("The complete vehicle pipeline requires four canonical wheels.");
        this.suspensionSamples = new Array(wheelCount);
        this.suspensionResponses = new Array(wheelCount);
        this.counterpartPointVelocities = new Array(wheelCount);
        this.auxiliaryContacts = new Array(wheelCount);
        this.wheelForceContacts = new Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1) {
            this.auxiliaryContacts[index] = new VehicleAuxiliaryWheelContact();
            this.counterpartPointVelocities[index] = PhysicsVector3.zero;
            this.wheelForceContacts[index] = emptyWheelForceContact(index);
        }
        this.highSpeedFrame = new VehicleHighSpeedSuspensionFrame(wheelCount);
        this.initializeContactBuffers();
    }
    step(input, deltaSeconds) {
        input.validate();
        this.input = input;
        this.simulation.step(deltaSeconds, this);
    }
    reset(bodyState) {
        this.runtime.reset(bodyState);
        this.simulation.resetDiagnostics();
        this.activeDeltaSeconds = 0;
        this.currentContactCount = 0;
        this.drivenWheelsOnGround = 0;
        this.playerAirControlApplied = false;
        this.lastStepResult = null;
        this.lastWheelForceFrame = null;
        this.lastTransmissionOutput = null;
        this.lastBodyCollisionResult = null;
        this.initializeContactBuffers();
    }
    beginStep(deltaSeconds) {
        this.activeDeltaSeconds = deltaSeconds;
        this.runtime.beginStep(deltaSeconds);
        const body = this.runtime.vehicle.state.body;
        body.hasContact = false;
        body.hasHitWall = false;
    }
    applyControlInput() { this.runtime.applyControlInput(this.input); }
    executePreBodyDynamics() {
        const vehicle = this.runtime.vehicle;
        const airborne = vehicle.state.auxiliary.airborne;
        if (!airborne.isInitialized) {
            VehicleAirborneSolver.initialize(airborne, vehicle.state.body, this.auxiliaryContacts, vehicle.state.supportedWheelCount, PhysicsVector3.unitY, false, false);
        }
        this.playerAirControlApplied = VehicleAirborneSolver.applyPlayerControl(vehicle, new VehicleAirborneControlInput(this.input.steering, 0, this.input.throttle > 0, this.input.handbrake, PhysicsVector3.add(vehicle.body.config.centerOfMass, vehicle.geometry.localForwardAxis), PhysicsVector3.add(vehicle.body.config.centerOfMass, vehicle.geometry.localUpAxis)), vehicle.state.supportedWheelCount, 1, this.activeDeltaSeconds);
        VehicleSurfaceResistanceSolver.process(vehicle, this.auxiliaryContacts, 0, false, this.activeDeltaSeconds);
        this.runtime.completeStage(DynamicVehicleRuntimeStage.preBodyDynamics);
    }
    executeBodyCollision() {
        const vehicle = this.runtime.vehicle;
        VehicleRecoverySolver.processLowSpeedRest(vehicle, new VehicleLowSpeedRestInput(VehicleOperationalStatus.playerControlled, false, vehicle.state.auxiliary.highSpeedSuspension.getPreviousCompression(3), vehicle.state.body.linearVelocity.length() / vehicle.physics.recovery.referenceStepsPerSecond, 0, false, false, false, false, false, false), this.activeDeltaSeconds);
        const bodyConfig = vehicle.body.config;
        this.lastBodyCollisionResult = this.runtime.bodyCollisionStepper.step(this.staticWorld, vehicle.body, vehicle.geometry, vehicle.physics.staticContactResponse, vehicle.physics.dynamicContactResponse, vehicle.physics.staticCollisionStep, new RigidBodyStaticCollisionStepInput(this.activeDeltaSeconds, bodyConfig.enableCollision, false, false, bodyConfig.isKinematic, false, false, false, true, false, false, true), this);
        this.sampleSuspension();
        this.mapAuxiliaryContacts();
        VehicleHighSpeedSuspensionSolver.process(vehicle, this.auxiliaryContacts, this.highSpeedFrame, this.activeDeltaSeconds);
        this.runtime.completeStage(DynamicVehicleRuntimeStage.bodyCollision);
    }
    executeBodyControl() {
        const vehicle = this.runtime.vehicle;
        const body = vehicle.body.config;
        const drag = vehicle.physics.dragCoefficient;
        const airResistance = drag <= 0.01 ? drag : drag / 1000 / 2;
        RigidBodyControlSolver.resolve(vehicle.body, vehicle.physics.bodyControl, new RigidBodyControlInput(this.activeDeltaSeconds, airResistance, body.useGravity, body.enableCollision, true, false, false, false, body.isKinematic, body.isKinematic, false));
        this.runtime.completeStage(DynamicVehicleRuntimeStage.bodyControl);
    }
    executeSuspension() {
        this.sampleSuspension();
        this.runtime.suspensionResponseSolver.resolve(this.runtime.vehicle, this.suspensionSamples, this.suspensionResponses, this.activeDeltaSeconds, PhysicsVector3.unitY, false, this.counterpartPointVelocities);
        this.commitSuspensionState();
        this.mapAuxiliaryContacts();
        VehicleRecoverySolver.applyRollOnToWheels(this.runtime.vehicle, this.auxiliaryContacts, VehicleOperationalStatus.playerControlled);
        this.runtime.completeStage(DynamicVehicleRuntimeStage.suspension);
    }
    executeWheelContactMemory() {
        const vehicle = this.runtime.vehicle;
        const memory = this.runtime.suspensionContactMemory;
        memory.advance(this.suspensionSamples, this.activeDeltaSeconds);
        this.drivenWheelsOnGround = 0;
        for (let index = 0; index < this.suspensionSamples.length; index += 1) {
            const current = this.suspensionSamples[index];
            const wheelConfig = vehicle.geometry.wheels[index];
            const wheelState = vehicle.state.wheels[index];
            if (current === undefined || wheelConfig === undefined || wheelState === undefined)
                continue;
            const tyrePresent = wheelState.tyreState !== VehicleTyreState.missing;
            const hasCurrent = current.hasCurrentSupport && tyrePresent;
            const hasSupport = memory.hasSupport(index) && tyrePresent;
            const contact = hasCurrent ? current : hasSupport ? memory.getRememberedSample(index) : current;
            if (contact === null)
                throw new Error("Remembered suspension sample is unavailable.");
            wheelState.hasContact = hasCurrent;
            wheelState.hasSupport = hasSupport;
            wheelState.surfaceId = contact.surfaceId;
            wheelState.contactPoint = contact.contactPoint;
            wheelState.contactNormal = contact.contactNormal;
            wheelState.suspensionCompression = Math.max(0, Math.min(1, contact.compression));
            const surface = this.getSurface(contact.surfaceId);
            this.wheelForceContacts[index] = new VehicleWheelForceContactSample(index, hasCurrent, hasSupport, contact.surfaceId, contact.contactPoint, contact.contactNormal, contact.compression, PhysicsVector3.zero, surface.tyreGrip, surface.adhesiveLimit, surface.wetGripMultiplier, isOffroadSurface(surface.category));
            if (hasSupport && wheelConfig.isDriven)
                this.drivenWheelsOnGround += 1;
        }
        vehicle.state.supportedWheelCount = memory.supportedWheelCount;
        vehicle.state.isAirborne = memory.isAirborne;
        this.runtime.completeStage(DynamicVehicleRuntimeStage.wheelContactMemory);
    }
    executeTransmission() {
        const vehicle = this.runtime.vehicle;
        const transmission = vehicle.physics.transmission;
        if (transmission === null)
            throw new Error("The complete vehicle pipeline requires a transmission configuration.");
        const forwardSpeed = getAxisSpeed(vehicle.state.body, vehicle.geometry.localForwardAxis);
        this.lastTransmissionOutput = VehicleTransmissionSolver.calculateDriveVelocityChange(transmission, new VehicleTransmissionInput(this.input.throttle, forwardSpeed, this.activeDeltaSeconds, this.drivenWheelsOnGround), this.runtime.transmissionState);
        vehicle.state.currentGear = this.lastTransmissionOutput.currentGear;
        vehicle.state.engineSpeed = Math.abs(this.lastTransmissionOutput.inertiaVelocityRatio);
        this.runtime.completeStage(DynamicVehicleRuntimeStage.transmission);
    }
    executeWheelForces() {
        const vehicle = this.runtime.vehicle;
        const steering = this.applySteeringSpeedLimit(this.shapeSteering(this.input.steering), this.input.handbrake);
        vehicle.state.steeringAngle = steering;
        this.lastWheelForceFrame = this.runtime.wheelForceSolver.resolve(vehicle, this.wheelForceContacts, new VehicleWheelForceControlInput(this.input.throttle, this.input.brake, this.input.handbrake, steering, this.input.secondarySteering * vehicle.physics.steeringLockRadians, this.requireTransmissionOutput().driveVelocityChange, true), this.activeDeltaSeconds);
        this.runtime.completeStage(DynamicVehicleRuntimeStage.wheelForces);
    }
    executePostWheelDynamics() {
        this.runtime.vehicle.state.auxiliary.highSpeedSuspension.capture(this.auxiliaryContacts);
        const airborne = VehicleAirborneSolver.advance(this.runtime.vehicle.state.auxiliary.airborne, this.runtime.vehicle.state.body, this.auxiliaryContacts, this.runtime.vehicle.state.supportedWheelCount, PhysicsVector3.unitY, false, false, this.playerAirControlApplied);
        this.runtime.vehicle.state.isAirborne = airborne.isAirborne;
        this.runtime.completeStage(DynamicVehicleRuntimeStage.postWheelDynamics);
    }
    publishTransform() {
        this.runtime.completeStage(DynamicVehicleRuntimeStage.transformPublish);
    }
    completeStep() {
        const vehicle = this.runtime.vehicle;
        this.runtime.completeStep();
        this.currentContactCount = 0;
        for (let index = 0; index < this.suspensionSamples.length; index += 1) {
            if (this.suspensionSamples[index].hasCurrentSupport) {
                this.currentContactCount += 1;
            }
        }
        const forwardSpeed = getAxisSpeed(vehicle.state.body, vehicle.geometry.localForwardAxis);
        const collision = this.requireBodyCollisionResult();
        this.lastStepResult = new VehicleSimulationStepResult(new PhysicsSimulationStepResult(collision.staticContactCount, collision.dynamicContactCount, collision.acceptedContactCount + collision.dynamicResponseCount, 0, Math.max(collision.maximumDamageImpulse, collision.maximumDynamicImpulse)), this.currentContactCount, vehicle.state.supportedWheelCount, forwardSpeed);
        this.activeDeltaSeconds = 0;
    }
    abortStep() {
        this.runtime.abortStep();
        this.activeDeltaSeconds = 0;
    }
    sampleSuspension() {
        const vehicle = this.runtime.vehicle;
        for (let index = 0; index < this.suspensionSamples.length; index += 1) {
            const sample = VehicleSuspensionSampler.sample(this.staticWorld, vehicle.state.body.transform, vehicle.geometry, index);
            this.suspensionSamples[index] = sample;
            this.counterpartPointVelocities[index] = PhysicsVector3.zero;
        }
    }
    mapAuxiliaryContacts() {
        for (let index = 0; index < this.suspensionSamples.length; index += 1) {
            const sample = this.suspensionSamples[index];
            if (sample === undefined)
                throw new Error("Suspension sample is unavailable.");
            const auxiliary = new VehicleAuxiliaryWheelContact();
            auxiliary.wheelIndex = index;
            auxiliary.hasContact = sample.hasContact;
            auxiliary.contactPoint = sample.contactPoint;
            auxiliary.contactNormal = sample.contactNormal;
            auxiliary.surfaceId = sample.surfaceId;
            auxiliary.surfaceCategory = this.getSurface(sample.surfaceId).category;
            auxiliary.isRailTrack = false;
            auxiliary.rawLineFraction = sample.rawLineFraction;
            auxiliary.compression = sample.compression;
            this.auxiliaryContacts[index] = auxiliary;
        }
    }
    commitSuspensionState() {
        const state = this.runtime.vehicle.state;
        let supportedWheelCount = 0;
        for (let index = 0; index < this.suspensionSamples.length; index += 1) {
            const sample = this.suspensionSamples[index];
            const response = this.suspensionResponses[index];
            const wheel = state.wheels[index];
            if (wheel === undefined)
                throw new Error("Vehicle wheel state is unavailable.");
            const hasContact = sample.hasCurrentSupport && wheel.tyreState !== VehicleTyreState.missing;
            wheel.hasContact = hasContact;
            wheel.hasSupport = hasContact;
            wheel.surfaceId = sample.surfaceId;
            wheel.contactPoint = sample.contactPoint;
            wheel.contactNormal = sample.contactNormal;
            wheel.suspensionCompression = Math.max(0, Math.min(1, sample.compression));
            wheel.suspensionSpringImpulse = response.applied ? response.springImpulse : 0;
            wheel.suspensionDampingImpulse = response.applied ? response.dampingImpulse : 0;
            if (hasContact)
                supportedWheelCount += 1;
        }
        state.supportedWheelCount = supportedWheelCount;
        state.isAirborne = supportedWheelCount === 0;
    }
    initializeContactBuffers() {
        const vehicle = this.runtime.vehicle;
        for (let index = 0; index < this.auxiliaryContacts.length; index += 1) {
            const wheel = vehicle.geometry.wheels[index];
            if (wheel === undefined)
                throw new Error("Vehicle wheel configuration is unavailable.");
            const auxiliary = new VehicleAuxiliaryWheelContact();
            auxiliary.wheelIndex = index;
            auxiliary.hasContact = false;
            auxiliary.contactPoint = wheel.suspensionEnd;
            auxiliary.contactNormal = vehicle.geometry.localUpAxis;
            auxiliary.surfaceId = 0;
            auxiliary.surfaceCategory = this.getSurface(0).category;
            auxiliary.isRailTrack = false;
            auxiliary.rawLineFraction = 1;
            auxiliary.compression = 1;
            this.auxiliaryContacts[index] = auxiliary;
            this.counterpartPointVelocities[index] = PhysicsVector3.zero;
            this.wheelForceContacts[index] = emptyWheelForceContact(index);
        }
    }
    requireTransmissionOutput() {
        if (this.lastTransmissionOutput === null)
            throw new Error("Vehicle transmission output is unavailable.");
        return this.lastTransmissionOutput;
    }
    requireBodyCollisionResult() {
        if (this.lastBodyCollisionResult === null)
            throw new Error("Vehicle body collision result is unavailable.");
        return this.lastBodyCollisionResult;
    }
    applySteeringSpeedLimit(steeringAngle, handbrake) {
        const vehicle = this.runtime.vehicle;
        const referenceRate = vehicle.physics.wheelForces.referenceStepsPerSecond;
        const speedForward = getAxisSpeed(vehicle.state.body, vehicle.geometry.localForwardAxis) / referenceRate;
        const leftSideUnsupported = !this.wheelForceContacts[0].hasSupport &&
            !this.wheelForceContacts[1].hasSupport;
        if (speedForward <= 0.01 || leftSideUnsupported)
            return steeringAngle;
        let traction = vehicle.physics.tractionMultiplier / vehicle.physics.wheelForces.tractionDivisor;
        traction *= vehicle.physics.wheelForces.tractionVelocityFraction / vehicle.physics.wheelForces.velocityFrequency;
        let steeringScale = this.getSurface(0).adhesiveLimit * traction * 16 / (speedForward * speedForward);
        steeringScale = Math.min(steeringScale, 1);
        const steeringLock = vehicle.physics.steeringLockRadians;
        steeringScale = steeringLock > 0.000001 ? Math.asin(steeringScale) / steeringLock : 1;
        const speedRight = getAxisSpeed(vehicle.state.body, vehicle.geometry.localRightAxis) / referenceRate;
        if (steeringAngle < 0 && speedRight > 0.05 || steeringAngle > 0 && speedRight < -0.05 || handbrake || steeringScale > 1)
            steeringScale = 1;
        return steeringAngle * steeringScale;
    }
    shapeSteering(normalized) {
        let shaped = normalized * normalized;
        if (normalized < 0)
            shaped = -shaped;
        return shaped * this.runtime.vehicle.physics.steeringLockRadians;
    }
    getSurface(surfaceId) {
        return surfaceId >= 0 && surfaceId < this.surfaces.length ? this.surfaces[surfaceId] : this.surfaces[0];
    }
    getAdhesiveLimit(contact) {
        const surface = this.getSurface(contact.worldSurfaceId);
        return surface.adhesiveLimit *
            this.runtime.vehicle.physics.staticContactResponse.referenceStepsPerSecond;
    }
}
function getAxisSpeed(body, localAxis) {
    const worldAxis = body.transform.basis.transformDirection(localAxis);
    if (worldAxis.lengthSquared() <= 0.000001 * 0.000001)
        return 0;
    return PhysicsVector3.dot(body.linearVelocity, PhysicsVector3.normalize(worldAxis));
}
function isOffroadSurface(category) {
    return category === PhysicsSurfaceCategory.loose || category === PhysicsSurfaceCategory.sand ||
        category === PhysicsSurfaceCategory.grass || category === PhysicsSurfaceCategory.mud ||
        category === PhysicsSurfaceCategory.ice;
}
function createSurfaceTable(surfaces) {
    if (surfaces === null || surfaces === undefined)
        throw new TypeError("surfaces is required.");
    let maximumId = 0;
    for (let index = 0; index < surfaces.length; index += 1) {
        const surface = surfaces[index];
        if (surface === undefined || surface === null)
            throw new TypeError("Surface entries cannot be null.");
        surface.validate();
        maximumId = Math.max(maximumId, surface.id);
    }
    const fallback = new PhysicsSurfaceConfig();
    fallback.id = 0;
    fallback.name = "Default";
    fallback.category = PhysicsSurfaceCategory.default;
    fallback.adhesiveLimit = 1;
    const table = new Array(maximumId + 1);
    const assigned = new Array(maximumId + 1).fill(false);
    table.fill(fallback);
    for (let index = 0; index < surfaces.length; index += 1) {
        const surface = surfaces[index];
        if (assigned[surface.id])
            throw new RangeError("Surface ids must be unique.");
        table[surface.id] = surface;
        assigned[surface.id] = true;
    }
    return table;
}
function emptyWheelForceContact(index) {
    return new VehicleWheelForceContactSample(index, false, false, 0, PhysicsVector3.zero, PhysicsVector3.zero, 0, PhysicsVector3.zero, 0, 0, 0, false);
}
