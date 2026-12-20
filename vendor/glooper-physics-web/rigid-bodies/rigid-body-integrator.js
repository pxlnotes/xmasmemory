import { PhysicsBasis, PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyAxisLocks } from "./rigid-body-config.js";
export class RigidBodyIntegrator {
    constructor() { }
    static step(body, world, deltaSeconds) {
        RigidBodyIntegrator.integrate(body, world, deltaSeconds);
        RigidBodyIntegrator.finalizeStep(body, world, deltaSeconds);
    }
    static integrate(body, world, deltaSeconds) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        RigidBodyIntegrator.validateDelta(deltaSeconds);
        if (deltaSeconds === 0)
            return;
        const state = body.state;
        const config = body.config;
        if (!body.isDynamic || state.isSleeping) {
            state.clearAccumulators();
            state.frictionLinearVelocity = PhysicsVector3.zero;
            state.frictionAngularVelocity = PhysicsVector3.zero;
            return;
        }
        RigidBodyIntegrator.mergeFriction(state, config.axisLocks);
        let acceleration = PhysicsVector3.divide(state.accumulatedForce, config.mass);
        if (config.useGravity)
            acceleration = PhysicsVector3.add(acceleration, world.gravity);
        const angularAcceleration = body.applyInverseAngularInertia(state.accumulatedTorque);
        state.linearVelocity = RigidBodyIntegrator.applyLinearLocks(PhysicsVector3.add(state.linearVelocity, PhysicsVector3.multiply(acceleration, deltaSeconds)), config.axisLocks);
        state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(PhysicsVector3.add(state.angularVelocity, PhysicsVector3.multiply(angularAcceleration, deltaSeconds)), config.axisLocks);
        state.linearVelocity = PhysicsVector3.multiply(state.linearVelocity, Math.fround(Math.exp(Math.fround(-config.linearDamping * deltaSeconds))));
        state.angularVelocity = PhysicsVector3.multiply(state.angularVelocity, Math.fround(Math.exp(Math.fround(-config.angularDamping * deltaSeconds))));
        RigidBodyIntegrator.integrateTransform(state, config, deltaSeconds);
        state.clearAccumulators();
        state.validate();
    }
    static finalizeStep(body, world, deltaSeconds) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        RigidBodyIntegrator.validateDelta(deltaSeconds);
        if (body.isDynamic && deltaSeconds > 0) {
            RigidBodyIntegrator.updateRestState(body, world, deltaSeconds);
        }
        body.state.validate();
    }
    static advanceTransform(body, deltaSeconds) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        RigidBodyIntegrator.validateDelta(deltaSeconds);
        if (deltaSeconds === 0 || !body.isDynamic || body.state.isSleeping)
            return;
        const state = body.state, config = body.config;
        state.linearVelocity = RigidBodyIntegrator.applyLinearLocks(state.linearVelocity, config.axisLocks);
        state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(state.angularVelocity, config.axisLocks);
        RigidBodyIntegrator.integrateTransform(state, config, deltaSeconds);
        state.validate();
    }
    static mergeFriction(state, axisLocks) {
        if (state === null || state === undefined)
            throw new TypeError("state is required.");
        state.linearVelocity = RigidBodyIntegrator.applyLinearLocks(PhysicsVector3.add(state.linearVelocity, state.frictionLinearVelocity), axisLocks);
        state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(PhysicsVector3.add(state.angularVelocity, state.frictionAngularVelocity), axisLocks);
        state.frictionLinearVelocity = PhysicsVector3.zero;
        state.frictionAngularVelocity = PhysicsVector3.zero;
    }
    static applyLinearLocks(value, locks) {
        return new PhysicsVector3(RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.linearX) ? 0 : value.x, RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.linearY) ? 0 : value.y, RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.linearZ) ? 0 : value.z);
    }
    static applyAngularLocks(value, locks) {
        return new PhysicsVector3(RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.angularX) ? 0 : value.x, RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.angularY) ? 0 : value.y, RigidBodyIntegrator.hasLock(locks, RigidBodyAxisLocks.angularZ) ? 0 : value.z);
    }
    static integrateTransform(state, config, deltaSeconds) {
        let basis = state.transform.basis;
        let position = PhysicsVector3.add(state.transform.position, PhysicsVector3.multiply(state.linearVelocity, deltaSeconds));
        const angularStep = PhysicsVector3.multiply(state.angularVelocity, deltaSeconds);
        if (angularStep.lengthSquared() > 0) {
            position = PhysicsVector3.add(position, PhysicsVector3.cross(angularStep, basis.transformDirection(PhysicsVector3.negate(config.centerOfMass))));
            basis = new PhysicsBasis(PhysicsVector3.add(basis.right, PhysicsVector3.cross(angularStep, basis.right)), PhysicsVector3.add(basis.forward, PhysicsVector3.cross(angularStep, basis.forward)), PhysicsVector3.add(basis.up, PhysicsVector3.cross(angularStep, basis.up))).reorthogonalize();
        }
        state.transform = new PhysicsTransform(position, basis);
    }
    static updateRestState(body, world, deltaSeconds) {
        const state = body.state;
        if (!body.config.canSleep || !state.hasContact) {
            state.sleepTimerSeconds = 0;
            return;
        }
        if (state.linearVelocity.lengthSquared() > Math.fround(world.linearSleepThreshold * world.linearSleepThreshold) ||
            state.angularVelocity.lengthSquared() > Math.fround(world.angularSleepThreshold * world.angularSleepThreshold)) {
            state.sleepTimerSeconds = 0;
            return;
        }
        state.sleepTimerSeconds = Math.fround(state.sleepTimerSeconds + deltaSeconds);
        if (state.sleepTimerSeconds < world.sleepDelaySeconds)
            return;
        state.linearVelocity = PhysicsVector3.zero;
        state.angularVelocity = PhysicsVector3.zero;
        state.frictionLinearVelocity = PhysicsVector3.zero;
        state.frictionAngularVelocity = PhysicsVector3.zero;
        state.isSleeping = true;
    }
    static validateDelta(deltaSeconds) {
        if (!PhysicsValidation.isFinite(deltaSeconds) || deltaSeconds < 0) {
            throw new RangeError("deltaSeconds must be finite and non-negative.");
        }
    }
    static hasLock(value, flag) {
        return (value & flag) !== 0;
    }
}
