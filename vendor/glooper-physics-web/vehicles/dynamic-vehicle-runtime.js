import { PhysicsBasis, PhysicsBasisReorthogonalizationMode, PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyState } from "../rigid-bodies/rigid-body-config.js";
import { DynamicVehicle } from "./dynamic-vehicle.js";
import { RigidBodyStaticCollisionStepper } from "./rigid-body-static-collision-step.js";
import { VehicleAuxiliaryState } from "./vehicle-auxiliary-state.js";
import { VehicleControlInput } from "./vehicle-control-input.js";
import { VehicleWheelState } from "./vehicle-physics-state.js";
import { VehicleSuspensionContactMemory } from "./vehicle-suspension-contact-memory.js";
import { VehicleSuspensionResponseSolver } from "./vehicle-suspension-response-solver.js";
import { VehicleTransmissionState } from "./vehicle-transmission-solver.js";
import { VehicleWheelForceSolver } from "./vehicle-wheel-force-solver.js";
export var DynamicVehicleRuntimeStage;
(function (DynamicVehicleRuntimeStage) {
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["controlInput"] = 0] = "controlInput";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["preBodyDynamics"] = 1] = "preBodyDynamics";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["bodyCollision"] = 2] = "bodyCollision";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["bodyControl"] = 3] = "bodyControl";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["suspension"] = 4] = "suspension";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["wheelContactMemory"] = 5] = "wheelContactMemory";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["transmission"] = 6] = "transmission";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["wheelForces"] = 7] = "wheelForces";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["postWheelDynamics"] = 8] = "postWheelDynamics";
    DynamicVehicleRuntimeStage[DynamicVehicleRuntimeStage["transformPublish"] = 9] = "transformPublish";
})(DynamicVehicleRuntimeStage || (DynamicVehicleRuntimeStage = {}));
export class DynamicVehicleRuntimeStatus {
    isStepInProgress;
    hasCompletedStep;
    lastStepCompleted;
    currentStepId;
    lastCompletedStepId;
    lastAbortedStepId;
    completedStageCount;
    requiredStageCount;
    nextRequiredStage;
    stageOrderViolationCount;
    lastCompletedDeltaSeconds;
    constructor(isStepInProgress, hasCompletedStep, lastStepCompleted, currentStepId, lastCompletedStepId, lastAbortedStepId, completedStageCount, requiredStageCount, nextRequiredStage, stageOrderViolationCount, lastCompletedDeltaSeconds) {
        this.isStepInProgress = isStepInProgress;
        this.hasCompletedStep = hasCompletedStep;
        this.lastStepCompleted = lastStepCompleted;
        this.currentStepId = currentStepId;
        this.lastCompletedStepId = lastCompletedStepId;
        this.lastAbortedStepId = lastAbortedStepId;
        this.completedStageCount = completedStageCount;
        this.requiredStageCount = requiredStageCount;
        this.nextRequiredStage = nextRequiredStage;
        this.stageOrderViolationCount = stageOrderViolationCount;
        this.lastCompletedDeltaSeconds = lastCompletedDeltaSeconds;
    }
    get isHealthy() {
        return this.hasCompletedStep && this.lastStepCompleted &&
            !this.isStepInProgress && this.stageOrderViolationCount === 0;
    }
}
const REQUIRED_STAGES = [
    DynamicVehicleRuntimeStage.controlInput,
    DynamicVehicleRuntimeStage.preBodyDynamics,
    DynamicVehicleRuntimeStage.bodyCollision,
    DynamicVehicleRuntimeStage.bodyControl,
    DynamicVehicleRuntimeStage.suspension,
    DynamicVehicleRuntimeStage.wheelContactMemory,
    DynamicVehicleRuntimeStage.transmission,
    DynamicVehicleRuntimeStage.wheelForces,
    DynamicVehicleRuntimeStage.postWheelDynamics,
    DynamicVehicleRuntimeStage.transformPublish,
];
export class DynamicVehicleRuntime {
    vehicle;
    suspensionResponseSolver;
    suspensionContactMemory;
    transmissionState;
    wheelForceSolver;
    bodyCollisionStepper;
    rollbackState;
    nextStageIndex = 0;
    nextStepId = 1n;
    pendingStepId = 0n;
    lastCompletedStepId = 0n;
    lastAbortedStepId = 0n;
    stageOrderViolationCount = 0;
    lastCompletedStageCount = 0;
    pendingDeltaSeconds = 0;
    lastCompletedDeltaSeconds = 0;
    isStepInProgress = false;
    hasCompletedStep = false;
    lastStepCompleted = false;
    previousTransformValue;
    currentTransformValue;
    constructor(bodyId, physics, geometry, initialBodyState) {
        this.vehicle = new DynamicVehicle(bodyId, physics, geometry, initialBodyState);
        this.rollbackState = new VehicleStateCheckpoint(this.vehicle.state.wheels.length, physics.wheelContactHoldDurationSeconds);
        this.suspensionResponseSolver = new VehicleSuspensionResponseSolver(this.vehicle.state.wheels.length);
        this.suspensionContactMemory = new VehicleSuspensionContactMemory(this.vehicle.state.wheels.length, physics.wheelContactHoldDurationSeconds);
        this.transmissionState = new VehicleTransmissionState();
        this.wheelForceSolver = new VehicleWheelForceSolver(physics.wheelForces.deterministicRandomSeed);
        this.bodyCollisionStepper = new RigidBodyStaticCollisionStepper(physics.staticCollisionStep.maximumContacts);
        this.currentTransformValue = this.vehicle.state.body.transform;
        this.previousTransformValue = this.currentTransformValue;
    }
    get previousTransform() { return this.previousTransformValue; }
    get currentTransform() { return this.currentTransformValue; }
    get status() {
        const nextRequiredStage = this.isStepInProgress && this.nextStageIndex < REQUIRED_STAGES.length
            ? REQUIRED_STAGES[this.nextStageIndex]
            : null;
        return new DynamicVehicleRuntimeStatus(this.isStepInProgress, this.hasCompletedStep, this.lastStepCompleted, this.pendingStepId, this.lastCompletedStepId, this.lastAbortedStepId, this.isStepInProgress ? this.nextStageIndex : this.lastCompletedStageCount, REQUIRED_STAGES.length, nextRequiredStage, this.stageOrderViolationCount, this.lastCompletedDeltaSeconds);
    }
    synchronizeExternalBodyState(bodyState) {
        if (bodyState === null || bodyState === undefined)
            throw new TypeError("bodyState is required.");
        bodyState.validate();
        if (this.isStepInProgress) {
            throw new Error("External body state cannot be synchronized during a vehicle step.");
        }
        copyBodyState(bodyState, this.vehicle.state.body);
        this.currentTransformValue = bodyState.transform;
        if (!this.hasCompletedStep)
            this.previousTransformValue = this.currentTransformValue;
    }
    beginStep(deltaSeconds) {
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        if (this.isStepInProgress) {
            this.stageOrderViolationCount += 1;
            throw new Error("A dynamic vehicle step is already in progress.");
        }
        this.rollbackState.capture(this);
        this.pendingStepId = this.nextStepId;
        this.nextStepId += 1n;
        this.pendingDeltaSeconds = deltaSeconds;
        this.nextStageIndex = 0;
        this.isStepInProgress = true;
        this.lastStepCompleted = false;
    }
    applyControlInput(input) {
        this.requireStage(DynamicVehicleRuntimeStage.controlInput);
        this.vehicle.setControlInput(input);
        this.nextStageIndex += 1;
    }
    completeStage(stage) {
        if (stage === DynamicVehicleRuntimeStage.controlInput) {
            this.stageOrderViolationCount += 1;
            throw new Error("Control input must be applied through applyControlInput.");
        }
        this.requireStage(stage);
        this.nextStageIndex += 1;
    }
    completeStep() {
        if (!this.isStepInProgress) {
            this.stageOrderViolationCount += 1;
            throw new Error("No dynamic vehicle step is in progress.");
        }
        if (this.nextStageIndex !== REQUIRED_STAGES.length) {
            this.stageOrderViolationCount += 1;
            const expected = REQUIRED_STAGES[this.nextStageIndex];
            throw new Error(`A dynamic vehicle step cannot complete before stage ${expected}.`);
        }
        this.vehicle.state.validate();
        this.previousTransformValue = this.currentTransformValue;
        this.currentTransformValue = this.vehicle.state.body.transform;
        this.lastCompletedStepId = this.pendingStepId;
        this.lastCompletedStageCount = this.nextStageIndex;
        this.lastCompletedDeltaSeconds = this.pendingDeltaSeconds;
        this.hasCompletedStep = true;
        this.lastStepCompleted = true;
        this.clearPendingStep();
    }
    abortStep() {
        if (!this.isStepInProgress)
            return;
        this.rollbackState.restore(this);
        this.lastAbortedStepId = this.pendingStepId;
        this.lastStepCompleted = false;
        this.clearPendingStep();
    }
    reset(bodyState) {
        if (bodyState === null || bodyState === undefined)
            throw new TypeError("bodyState is required.");
        bodyState.validate();
        if (this.isStepInProgress)
            this.abortStep();
        copyBodyState(bodyState, this.vehicle.state.body);
        resetVehicleState(this.vehicle);
        this.suspensionContactMemory.reset();
        this.transmissionState.reset();
        this.wheelForceSolver.reset(this.vehicle.physics.wheelForces.deterministicRandomSeed);
        this.vehicle.setControlInput(new VehicleControlInput(0, 0, 0, false));
        this.previousTransformValue = bodyState.transform;
        this.currentTransformValue = bodyState.transform;
        this.nextStepId = 1n;
        this.pendingStepId = 0n;
        this.lastCompletedStepId = 0n;
        this.lastAbortedStepId = 0n;
        this.stageOrderViolationCount = 0;
        this.lastCompletedStageCount = 0;
        this.pendingDeltaSeconds = 0;
        this.lastCompletedDeltaSeconds = 0;
        this.nextStageIndex = 0;
        this.isStepInProgress = false;
        this.hasCompletedStep = false;
        this.lastStepCompleted = false;
    }
    getInterpolatedTransform(amount) {
        PhysicsValidation.requireUnit(amount, "amount");
        const previous = this.previousTransformValue.basis;
        const current = this.currentTransformValue.basis;
        const basis = new PhysicsBasis(PhysicsVector3.lerp(previous.right, current.right, amount), PhysicsVector3.lerp(previous.forward, current.forward, amount), PhysicsVector3.lerp(previous.up, current.up, amount)).reorthogonalize(PhysicsBasisReorthogonalizationMode.preserveUp);
        return new PhysicsTransform(PhysicsVector3.lerp(this.previousTransformValue.position, this.currentTransformValue.position, amount), basis);
    }
    requireStage(stage) {
        if (!this.isStepInProgress) {
            this.stageOrderViolationCount += 1;
            throw new Error("No dynamic vehicle step is in progress.");
        }
        if (!Number.isInteger(stage) || stage < DynamicVehicleRuntimeStage.controlInput ||
            stage > DynamicVehicleRuntimeStage.transformPublish) {
            this.stageOrderViolationCount += 1;
            throw new RangeError("stage is invalid.");
        }
        if (this.nextStageIndex >= REQUIRED_STAGES.length) {
            this.stageOrderViolationCount += 1;
            throw new Error("The dynamic vehicle step already contains every stage.");
        }
        const expected = REQUIRED_STAGES[this.nextStageIndex];
        if (stage !== expected) {
            this.stageOrderViolationCount += 1;
            throw new Error(`Dynamic vehicle stage order violation: expected ${expected}, received ${stage}.`);
        }
    }
    clearPendingStep() {
        this.pendingStepId = 0n;
        this.pendingDeltaSeconds = 0;
        this.nextStageIndex = 0;
        this.isStepInProgress = false;
    }
}
class VehicleStateCheckpoint {
    wheels;
    body = new RigidBodyState();
    auxiliary;
    contactMemory;
    transmission = new VehicleTransmissionState();
    controlInput = new VehicleControlInput(0, 0, 0, false);
    wheelForceRandomState = 0;
    currentGear = 0;
    engineSpeed = 0;
    gasPedal = 0;
    brakePedal = 0;
    steeringAngle = 0;
    damage = 0;
    tyreTemperature = 0;
    isAirborne = false;
    supportedWheelCount = 0;
    constructor(wheelCount, contactHoldDurationSeconds) {
        this.wheels = new Array(wheelCount);
        for (let index = 0; index < wheelCount; index += 1)
            this.wheels[index] = new VehicleWheelState();
        this.auxiliary = new VehicleAuxiliaryState(wheelCount);
        this.contactMemory = new VehicleSuspensionContactMemory(wheelCount, contactHoldDurationSeconds);
    }
    capture(runtime) {
        const vehicle = runtime.vehicle;
        const state = vehicle.state;
        copyBodyState(state.body, this.body);
        copyWheelStates(state.wheels, this.wheels);
        this.controlInput = vehicle.controlInput;
        this.currentGear = state.currentGear;
        this.engineSpeed = state.engineSpeed;
        this.gasPedal = state.gasPedal;
        this.brakePedal = state.brakePedal;
        this.steeringAngle = state.steeringAngle;
        this.damage = state.damage;
        this.tyreTemperature = state.tyreTemperature;
        this.isAirborne = state.isAirborne;
        this.supportedWheelCount = state.supportedWheelCount;
        this.auxiliary.copyFrom(state.auxiliary);
        this.contactMemory.copyFrom(runtime.suspensionContactMemory);
        this.transmission.copyFrom(runtime.transmissionState);
        this.wheelForceRandomState = runtime.wheelForceSolver.captureDeterministicState();
    }
    restore(runtime) {
        const vehicle = runtime.vehicle;
        const state = vehicle.state;
        copyBodyState(this.body, state.body);
        copyWheelStates(this.wheels, state.wheels);
        state.currentGear = this.currentGear;
        state.engineSpeed = this.engineSpeed;
        state.gasPedal = this.gasPedal;
        state.brakePedal = this.brakePedal;
        state.steeringAngle = this.steeringAngle;
        state.damage = this.damage;
        state.tyreTemperature = this.tyreTemperature;
        state.isAirborne = this.isAirborne;
        state.supportedWheelCount = this.supportedWheelCount;
        state.auxiliary.copyFrom(this.auxiliary);
        runtime.suspensionContactMemory.copyFrom(this.contactMemory);
        runtime.transmissionState.copyFrom(this.transmission);
        runtime.wheelForceSolver.restoreDeterministicState(this.wheelForceRandomState);
        vehicle.setControlInput(this.controlInput);
    }
}
function resetVehicleState(vehicle) {
    const state = vehicle.state;
    for (let index = 0; index < state.wheels.length; index += 1)
        state.wheels[index] = new VehicleWheelState();
    state.currentGear = 0;
    state.engineSpeed = 0;
    state.gasPedal = 0;
    state.brakePedal = 0;
    state.steeringAngle = 0;
    state.damage = 0;
    state.tyreTemperature = 1;
    state.isAirborne = true;
    state.supportedWheelCount = 0;
    state.auxiliary.reset(vehicle.physics);
}
function copyWheelStates(source, target) {
    for (let index = 0; index < source.length; index += 1) {
        const from = source[index];
        const to = target[index];
        to.hasContact = from.hasContact;
        to.hasSupport = from.hasSupport;
        to.surfaceId = from.surfaceId;
        to.contactPoint = from.contactPoint;
        to.contactNormal = from.contactNormal;
        to.suspensionCompression = from.suspensionCompression;
        to.suspensionSpringImpulse = from.suspensionSpringImpulse;
        to.suspensionDampingImpulse = from.suspensionDampingImpulse;
        to.angularSpeed = from.angularSpeed;
        to.rotation = from.rotation;
        to.motionState = from.motionState;
        to.tyreState = from.tyreState;
    }
}
function copyBodyState(source, target) {
    target.transform = source.transform;
    target.linearVelocity = source.linearVelocity;
    target.angularVelocity = source.angularVelocity;
    target.frictionLinearVelocity = source.frictionLinearVelocity;
    target.frictionAngularVelocity = source.frictionAngularVelocity;
    target.accumulatedForce = source.accumulatedForce;
    target.accumulatedTorque = source.accumulatedTorque;
    target.isSleeping = source.isSleeping;
    target.hasContact = source.hasContact;
    target.hasHitWall = source.hasHitWall;
    target.sleepTimerSeconds = source.sleepTimerSeconds;
}
