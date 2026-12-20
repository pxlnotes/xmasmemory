import { physicsId } from "../core/physics-id.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyIntegrator } from "./rigid-body-integrator.js";
export class DynamicRigidBody {
    id;
    config;
    state;
    initialState;
    constructor(id, config, state) {
        this.id = physicsId(id);
        if (this.id <= 0n)
            throw new RangeError("Rigid body ID must be positive.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (state === null || state === undefined)
            throw new TypeError("state is required.");
        config.validate();
        state.validate();
        this.config = config;
        this.state = state;
        this.initialState = DynamicRigidBody.capture(state);
    }
    get isDynamic() { return !this.config.isKinematic; }
    get worldCenterOfMass() {
        return this.state.transform.transformPoint(this.config.centerOfMass);
    }
    get bodyRelativeCenterOfMass() {
        return this.state.transform.basis.transformDirection(this.config.centerOfMass);
    }
    applyForce(force) {
        this.requireFinite(force, "force");
        if (!this.isDynamic)
            return;
        this.state.accumulatedForce = PhysicsVector3.add(this.state.accumulatedForce, force);
        this.wake();
    }
    applyTorque(torque) {
        this.requireFinite(torque, "torque");
        if (!this.isDynamic)
            return;
        this.state.accumulatedTorque = PhysicsVector3.add(this.state.accumulatedTorque, torque);
        this.wake();
    }
    applyForceAtWorldPoint(force, worldPoint) {
        this.requireFinite(force, "force");
        this.requireFinite(worldPoint, "worldPoint");
        if (!this.isDynamic)
            return;
        this.state.accumulatedForce = PhysicsVector3.add(this.state.accumulatedForce, force);
        this.state.accumulatedTorque = PhysicsVector3.add(this.state.accumulatedTorque, PhysicsVector3.cross(PhysicsVector3.subtract(worldPoint, this.worldCenterOfMass), force));
        this.wake();
    }
    applyImpulse(impulse) {
        this.requireFinite(impulse, "impulse");
        if (!this.isDynamic)
            return;
        this.state.linearVelocity = RigidBodyIntegrator.applyLinearLocks(PhysicsVector3.add(this.state.linearVelocity, PhysicsVector3.divide(impulse, this.config.mass)), this.config.axisLocks);
        this.wake();
    }
    applyAngularImpulse(angularImpulse) {
        this.requireFinite(angularImpulse, "angularImpulse");
        if (!this.isDynamic)
            return;
        this.state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(PhysicsVector3.add(this.state.angularVelocity, this.applyInverseAngularInertia(angularImpulse)), this.config.axisLocks);
        this.wake();
    }
    /** Native internal solver operation; no renderer or world dependency. */
    applyInverseAngularInertia(worldValue) {
        const unlocked = RigidBodyIntegrator.applyAngularLocks(worldValue, this.config.axisLocks);
        if (!this.config.useAnisotropicAngularInertia) {
            return PhysicsVector3.divide(unlocked, this.config.angularMass);
        }
        const basis = this.state.transform.basis;
        const local = new PhysicsVector3(PhysicsVector3.dot(unlocked, basis.right), PhysicsVector3.dot(unlocked, basis.forward), PhysicsVector3.dot(unlocked, basis.up));
        const localResult = new PhysicsVector3(local.x / this.config.angularInertia.x, local.y / this.config.angularInertia.y, local.z / this.config.angularInertia.z);
        return RigidBodyIntegrator.applyAngularLocks(basis.transformDirection(localResult), this.config.axisLocks);
    }
    calculateAngularInverseMass(worldDirection) {
        return PhysicsVector3.dot(worldDirection, this.applyInverseAngularInertia(worldDirection));
    }
    applyImpulseAtWorldPoint(impulse, worldPoint) {
        this.requireFinite(impulse, "impulse");
        this.requireFinite(worldPoint, "worldPoint");
        if (!this.isDynamic)
            return;
        this.applyImpulse(impulse);
        this.applyAngularImpulse(PhysicsVector3.cross(PhysicsVector3.subtract(worldPoint, this.worldCenterOfMass), impulse));
    }
    getVelocityAtWorldPoint(worldPoint) {
        this.requireFinite(worldPoint, "worldPoint");
        return this.getVelocityAtLever(PhysicsVector3.subtract(worldPoint, this.worldCenterOfMass));
    }
    getVelocityAtBodyRelativePoint(bodyRelativePoint) {
        this.requireFinite(bodyRelativePoint, "bodyRelativePoint");
        return this.getVelocityAtLever(PhysicsVector3.subtract(bodyRelativePoint, this.bodyRelativeCenterOfMass));
    }
    wake() {
        this.state.isSleeping = false;
        this.state.sleepTimerSeconds = 0;
    }
    reset() {
        const snapshot = this.initialState;
        this.state.transform = snapshot.transform;
        this.state.linearVelocity = snapshot.linearVelocity;
        this.state.angularVelocity = snapshot.angularVelocity;
        this.state.frictionLinearVelocity = snapshot.frictionLinearVelocity;
        this.state.frictionAngularVelocity = snapshot.frictionAngularVelocity;
        this.state.accumulatedForce = snapshot.accumulatedForce;
        this.state.accumulatedTorque = snapshot.accumulatedTorque;
        this.state.isSleeping = snapshot.isSleeping;
        this.state.hasContact = snapshot.hasContact;
        this.state.hasHitWall = snapshot.hasHitWall;
        this.state.sleepTimerSeconds = snapshot.sleepTimerSeconds;
    }
    getVelocityAtLever(lever) {
        const linear = PhysicsVector3.add(this.state.linearVelocity, this.state.frictionLinearVelocity);
        const angular = PhysicsVector3.add(this.state.angularVelocity, this.state.frictionAngularVelocity);
        return PhysicsVector3.add(linear, PhysicsVector3.cross(angular, lever));
    }
    requireFinite(value, parameterName) {
        if (!value.isFinite)
            throw new RangeError(`${parameterName} must be finite.`);
    }
    static capture(state) {
        return {
            transform: state.transform,
            linearVelocity: state.linearVelocity,
            angularVelocity: state.angularVelocity,
            frictionLinearVelocity: state.frictionLinearVelocity,
            frictionAngularVelocity: state.frictionAngularVelocity,
            accumulatedForce: state.accumulatedForce,
            accumulatedTorque: state.accumulatedTorque,
            isSleeping: state.isSleeping,
            hasContact: state.hasContact,
            hasHitWall: state.hasHitWall,
            sleepTimerSeconds: state.sleepTimerSeconds,
        };
    }
}
