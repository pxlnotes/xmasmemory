import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { DynamicRigidBody } from "../../rigid-bodies/dynamic-rigid-body.js";
import { RigidBodyState } from "../../rigid-bodies/rigid-body-config.js";
import { RigidBodyIntegrator } from "../../rigid-bodies/rigid-body-integrator.js";
export class VehicleFluidInteractionConfig {
    enabled = true;
    minimumSubmersion = Math.fround(0.03);
    fullDragSubmersion = Math.fround(0.78);
    submersionExponent = Math.fround(1.25);
    horizontalDragPerSecond = Math.fround(1.2);
    verticalDragPerSecond = Math.fround(0.35);
    angularDragPerSecond = Math.fround(0.75);
    validate() {
        PhysicsValidation.requireUnit(this.minimumSubmersion, "minimumSubmersion");
        PhysicsValidation.requireUnit(this.fullDragSubmersion, "fullDragSubmersion");
        if (this.fullDragSubmersion <= this.minimumSubmersion)
            throw new RangeError("fullDragSubmersion is invalid.");
        PhysicsValidation.requirePositive(this.submersionExponent, "submersionExponent");
        PhysicsValidation.requireNonNegative(this.horizontalDragPerSecond, "horizontalDragPerSecond");
        PhysicsValidation.requireNonNegative(this.verticalDragPerSecond, "verticalDragPerSecond");
        PhysicsValidation.requireNonNegative(this.angularDragPerSecond, "angularDragPerSecond");
    }
}
export class VehicleFluidInteractionSample {
    submersion;
    surfaceNormal;
    fluidVelocity;
    constructor(submersion, surfaceNormal, fluidVelocity) {
        this.submersion = submersion;
        this.surfaceNormal = surfaceNormal;
        this.fluidVelocity = fluidVelocity;
    }
    /** @internal */ validate() {
        PhysicsValidation.requireUnit(this.submersion, "submersion");
        if (!this.surfaceNormal.isFinite || this.surfaceNormal.lengthSquared() <= 0.0000001)
            throw new RangeError("surfaceNormal is invalid.");
        if (!this.fluidVelocity.isFinite)
            throw new RangeError("fluidVelocity is invalid.");
    }
}
export class VehicleFluidInteractionResult {
    applied;
    submersion;
    effectiveDrag;
    linearSpeedBefore;
    linearSpeedAfter;
    angularSpeedBefore;
    angularSpeedAfter;
    constructor(applied, submersion, effectiveDrag, linearSpeedBefore, linearSpeedAfter, angularSpeedBefore, angularSpeedAfter) {
        this.applied = applied;
        this.submersion = submersion;
        this.effectiveDrag = effectiveDrag;
        this.linearSpeedBefore = linearSpeedBefore;
        this.linearSpeedAfter = linearSpeedAfter;
        this.angularSpeedBefore = angularSpeedBefore;
        this.angularSpeedAfter = angularSpeedAfter;
    }
}
export class VehicleFluidInteractionSolver {
    static epsilon = 0.000001;
    constructor() { }
    static process(body, config, sample, deltaSeconds) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        sample.validate();
        PhysicsValidation.requireNonNegative(deltaSeconds, "deltaSeconds");
        const state = body.state;
        const linearSpeedBefore = VehicleFluidInteractionSolver.combinedLinearVelocity(state).length();
        const angularSpeedBefore = VehicleFluidInteractionSolver.combinedAngularVelocity(state).length();
        if (!config.enabled || !body.isDynamic || deltaSeconds <= 0 || sample.submersion <= config.minimumSubmersion) {
            return new VehicleFluidInteractionResult(false, sample.submersion, 0, linearSpeedBefore, linearSpeedBefore, angularSpeedBefore, angularSpeedBefore);
        }
        const normalized = VehicleFluidInteractionSolver.clamp01((sample.submersion - config.minimumSubmersion) /
            Math.max(VehicleFluidInteractionSolver.epsilon, config.fullDragSubmersion - config.minimumSubmersion));
        const effectiveDrag = Math.pow(normalized, config.submersionExponent);
        const normal = PhysicsVector3.normalize(sample.surfaceNormal);
        const horizontalFactor = VehicleFluidInteractionSolver.calculateDamping(config.horizontalDragPerSecond, effectiveDrag, deltaSeconds);
        const verticalFactor = VehicleFluidInteractionSolver.calculateDamping(config.verticalDragPerSecond, effectiveDrag, deltaSeconds);
        const angularFactor = VehicleFluidInteractionSolver.calculateDamping(config.angularDragPerSecond, effectiveDrag, deltaSeconds);
        const relative = PhysicsVector3.subtract(state.linearVelocity, sample.fluidVelocity);
        state.linearVelocity = PhysicsVector3.add(sample.fluidVelocity, VehicleFluidInteractionSolver.dampLinear(relative, normal, horizontalFactor, verticalFactor));
        state.frictionLinearVelocity = VehicleFluidInteractionSolver.dampLinear(state.frictionLinearVelocity, normal, horizontalFactor, verticalFactor);
        state.angularVelocity = PhysicsVector3.multiply(state.angularVelocity, angularFactor);
        state.frictionAngularVelocity = PhysicsVector3.multiply(state.frictionAngularVelocity, angularFactor);
        state.linearVelocity = RigidBodyIntegrator.applyLinearLocks(state.linearVelocity, body.config.axisLocks);
        state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(state.angularVelocity, body.config.axisLocks);
        state.frictionLinearVelocity = RigidBodyIntegrator.applyLinearLocks(state.frictionLinearVelocity, body.config.axisLocks);
        state.frictionAngularVelocity = RigidBodyIntegrator.applyAngularLocks(state.frictionAngularVelocity, body.config.axisLocks);
        state.validate();
        return new VehicleFluidInteractionResult(true, sample.submersion, effectiveDrag, linearSpeedBefore, VehicleFluidInteractionSolver.combinedLinearVelocity(state).length(), angularSpeedBefore, VehicleFluidInteractionSolver.combinedAngularVelocity(state).length());
    }
    static dampLinear(velocity, normal, horizontalFactor, verticalFactor) {
        const vertical = PhysicsVector3.multiply(normal, PhysicsVector3.dot(velocity, normal));
        const horizontal = PhysicsVector3.subtract(velocity, vertical);
        return PhysicsVector3.add(PhysicsVector3.multiply(horizontal, horizontalFactor), PhysicsVector3.multiply(vertical, verticalFactor));
    }
    static combinedLinearVelocity(state) { return PhysicsVector3.add(state.linearVelocity, state.frictionLinearVelocity); }
    static combinedAngularVelocity(state) { return PhysicsVector3.add(state.angularVelocity, state.frictionAngularVelocity); }
    static calculateDamping(rate, drag, delta) { return Math.exp(-rate * drag * delta); }
    static clamp01(value) { return Math.max(0, Math.min(1, value)); }
}
