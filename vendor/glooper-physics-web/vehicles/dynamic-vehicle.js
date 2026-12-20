import { PhysicsTransform } from "../core/physics-transform.js";
import { physicsId } from "../core/physics-id.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { DynamicRigidBody } from "../rigid-bodies/dynamic-rigid-body.js";
import { RigidBodyState } from "../rigid-bodies/rigid-body-config.js";
import { VehicleControlInput } from "./vehicle-control-input.js";
import { VehiclePhysicsState, VehicleWheelState } from "./vehicle-physics-state.js";
export class DynamicVehicle {
    physics;
    geometry;
    state;
    body;
    input = new VehicleControlInput(0, 0, 0, false);
    constructor(bodyId, physics, geometry, initialBodyState) {
        if (physics === null || physics === undefined)
            throw new TypeError("physics is required.");
        if (geometry === null || geometry === undefined)
            throw new TypeError("geometry is required.");
        if (initialBodyState === null || initialBodyState === undefined)
            throw new TypeError("initialBodyState is required.");
        physics.validate();
        geometry.validate();
        initialBodyState.validate();
        if (geometry.wheels.length === 0) {
            throw new RangeError("A dynamic vehicle requires at least one wheel.");
        }
        this.physics = physics;
        this.geometry = geometry;
        this.state = new VehiclePhysicsState(geometry.wheels.length);
        copyBodyState(initialBodyState, this.state.body);
        this.state.auxiliary.reset(physics);
        this.body = new DynamicRigidBody(physicsId(bodyId), physics.body, this.state.body);
    }
    get controlInput() { return this.input; }
    setControlInput(input) {
        input.validate();
        this.input = input;
        this.state.gasPedal = input.throttle;
        this.state.brakePedal = input.brake;
        this.state.steeringAngle = input.steering * this.physics.steeringLockRadians;
    }
    synchronize(transform, linearVelocity, angularVelocity) {
        if (!transform.isFinite)
            throw new RangeError("transform is invalid.");
        if (!linearVelocity.isFinite)
            throw new RangeError("linearVelocity is invalid.");
        if (!angularVelocity.isFinite)
            throw new RangeError("angularVelocity is invalid.");
        const body = this.state.body;
        body.transform = transform;
        body.linearVelocity = linearVelocity;
        body.angularVelocity = angularVelocity;
        body.frictionLinearVelocity = PhysicsVector3.zero;
        body.frictionAngularVelocity = PhysicsVector3.zero;
        body.isSleeping = false;
        body.hasContact = false;
        body.hasHitWall = false;
        body.sleepTimerSeconds = 0;
        body.clearAccumulators();
        for (let index = 0; index < this.state.wheels.length; index += 1) {
            this.state.wheels[index] = new VehicleWheelState();
        }
        this.state.supportedWheelCount = 0;
        this.state.isAirborne = true;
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
