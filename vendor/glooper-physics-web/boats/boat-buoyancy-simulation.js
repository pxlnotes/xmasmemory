import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsBasis, PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { DynamicRigidBody } from "../rigid-bodies/dynamic-rigid-body.js";
import { RigidBodyAxisLocks, RigidBodyState } from "../rigid-bodies/rigid-body-config.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { RigidBodyStaticContactResponseConfig } from "../collision/rigid-body-static-contact-response-solver.js";
import { RigidBodyDynamicContactResponseConfig } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { RigidBodyStaticCollisionStepper, RigidBodyStaticCollisionStepConfig, RigidBodyStaticCollisionStepInput } from "../vehicles/rigid-body-static-collision-step.js";
import { BoatPhysicsConfig } from "./boat-physics-config.js";
import { BoatDriveInput } from "./boat-propulsion-config.js";
import { BoatPropulsionController } from "./boat-propulsion-controller.js";
import { BoatRuntimeConfig as C } from "./boat-runtime-config.js";
const f = Math.fround;
export class BoatBuoyancySimulation {
    physics;
    water;
    points = new Array(9);
    collision = new RigidBodyStaticCollisionStepper();
    response = new RigidBodyStaticContactResponseConfig();
    dynamicResponse = new RigidBodyDynamicContactResponseConfig();
    collisionSettings = new RigidBodyStaticCollisionStepConfig();
    body;
    propulsion;
    wetSamplesValue = 0;
    staticContactsValue = 0;
    immersionValue = 0;
    buoyancyForceNewtonsValue = 0;
    constructor(bodyId, physics, water, spawn) {
        this.physics = physics;
        this.water = water;
        if (physics == null || water == null)
            throw new TypeError("Boat configuration and water are required.");
        physics.validate();
        physics.body.canSleep = false;
        const state = new RigidBodyState();
        state.transform = spawn;
        this.body = new DynamicRigidBody(bodyId, physics.body, state);
        this.propulsion = physics.propulsion === null ? null : new BoatPropulsionController(physics.propulsion);
        for (let z = 0; z < 3; z++) {
            for (let x = 0; x < 3; x++) {
                this.points[z * 3 + x] = new V(f(physics.buoyancyMinimum.x + f(f(f(physics.buoyancyMaximum.x - physics.buoyancyMinimum.x) * x) * 0.5)), 0, f(physics.buoyancyMinimum.z + f(f(f(physics.buoyancyMaximum.z - physics.buoyancyMinimum.z) * z) * 0.5)));
            }
        }
        this.response.referenceStepsPerSecond = physics.referenceStepsPerSecond;
        this.response.gravityAccelerationMagnitude = physics.gravityMetersPerSecondSquared;
    }
    get wetSamples() { return this.wetSamplesValue; }
    get staticContacts() { return this.staticContactsValue; }
    get immersion() { return this.immersionValue; }
    get buoyancyForceNewtons() { return this.buoyancyForceNewtonsValue; }
    reset(spawn) {
        this.body.reset();
        this.body.state.transform = spawn;
        this.propulsion?.reset();
        this.wetSamplesValue = this.staticContactsValue = this.immersionValue = this.buoyancyForceNewtonsValue = 0;
    }
    step(staticWorld, dt, input = new BoatDriveInput()) {
        PhysicsValidation.requirePositive(dt, "dt");
        const body = this.body;
        const physics = this.physics;
        const hadSolidContact = body.state.hasHitWall;
        RigidBodyIntegrator.mergeFriction(body.state, RigidBodyAxisLocks.none);
        body.state.clearAccumulators();
        body.state.hasContact = body.state.hasHitWall = false;
        body.applyImpulse(V.multiply(V.multiply(V.multiply(V.negate(V.unitY), physics.gravityMetersPerSecondSquared), body.config.mass), dt));
        this.wetSamplesValue = this.immersionValue = this.buoyancyForceNewtonsValue = 0;
        const rate = physics.referenceStepsPerSecond;
        const volumeDivisor = f(1 / f(f(physics.buoyancyMaximum.y - physics.buoyancyMinimum.y) * 9));
        const transform = body.state.transform;
        let angularImpulse = V.zero;
        let totalImpulse = 0;
        let weightedPoint = V.zero;
        for (let i = 0; i < 9; i++) {
            const localPoint = this.points[i];
            const point = transform.transformPoint(localPoint);
            const sample = this.water.trySample(point);
            if (sample === null)
                continue;
            let height = f(sample.height - point.y);
            if (height < physics.buoyancyMinimum.y)
                continue;
            height = Math.min(height, physics.buoyancyMaximum.y);
            const weight = physics.volumeDistribution[i];
            const depth = f(f(height - physics.buoyancyMinimum.y) - f(1 - weight));
            if (depth <= 0)
                continue;
            let volume = f(depth * weight);
            volume = f(volume * volume);
            this.immersionValue = f(this.immersionValue + f(volume * volumeDivisor));
            this.wetSamplesValue++;
            const normal = V.divide(V.add(sample.normal, V.multiply(V.unitY, 2)), 3);
            const velocity = V.subtract(body.getVelocityAtWorldPoint(point), sample.velocity);
            const damping = Math.max(0, f(1 - f(f(V.dot(velocity, normal) / rate) * physics.immersionDamping)));
            const impulse = f(f(f(f(f(f(physics.buoyancyPerReferenceStepSquared * rate) * rate) * dt) * volume) * volumeDivisor) * damping);
            totalImpulse = f(totalImpulse + impulse);
            const appliedPoint = transform.transformPoint(new V(localPoint.x, height, localPoint.z));
            weightedPoint = V.add(weightedPoint, V.multiply(V.subtract(appliedPoint, transform.position), impulse));
            angularImpulse = V.add(angularImpulse, V.cross(V.subtract(appliedPoint, body.worldCenterOfMass), V.multiply(normal, impulse)));
        }
        body.applyImpulse(V.multiply(V.unitY, totalImpulse));
        body.applyAngularImpulse(angularImpulse);
        this.buoyancyForceNewtonsValue = f(totalImpulse / dt);
        this.propulsion?.step(body, physics, this.water, input, dt, totalImpulse, V.add(transform.position, totalImpulse > 0 ? V.divide(weightedPoint, totalImpulse) : V.zero), hadSolidContact);
        if (this.wetSamplesValue > 0 && !hadSolidContact)
            this.applyResistance(dt);
        const result = this.collision.step(staticWorld, body, physics.geometry, this.response, this.dynamicResponse, this.collisionSettings, new RigidBodyStaticCollisionStepInput(dt, true, false, false, false, false, false, false, false, false, false, true), this);
        this.staticContactsValue = result.staticContactCount;
    }
    applyResistance(dt) {
        const body = this.body;
        const physics = this.physics;
        const rate = physics.referenceStepsPerSecond;
        const basis = body.state.transform.basis;
        let speed = BoatBuoyancySimulation.toLocal(basis, body.state.linearVelocity);
        const forwardSpeed = f(speed.z / rate);
        const factor = f(1 / f(1 + f(f(f(f(f(this.immersionValue * this.immersionValue) * physics.waterResistanceForce) *
            body.config.mass) / C.waterResistanceMassDivisor) * f(f(forwardSpeed * forwardSpeed) + C.minimumForwardResistance))));
        const damping = BoatBuoyancySimulation.pow(V.multiply(physics.moveResistance, factor), f(f(dt * rate) * 0.5));
        speed = new V(f(speed.x * damping.x), f(speed.y * damping.y), f(speed.z * damping.z));
        const worldSpeed = basis.transformDirection(speed);
        body.state.linearVelocity = new V(worldSpeed.x, f(worldSpeed.y * (worldSpeed.y <= 0 ? f(f(1 + damping.y) * 0.5) : damping.y)), worldSpeed.z);
        const forward = basis.transformDirection(V.unitZ);
        const up = basis.transformDirection(V.unitY);
        const dragImpulse = f(f(f(damping.z - 1) * speed.z) * body.config.mass);
        body.applyAngularImpulse(V.cross(V.subtract(V.negate(up), body.bodyRelativeCenterOfMass), V.multiply(forward, dragImpulse)));
        let turn = BoatBuoyancySimulation.toLocal(basis, body.state.angularVelocity);
        const resistance = BoatBuoyancySimulation.pow(physics.turnResistance, f(dt * rate));
        const referencePitch = f(turn.x / rate);
        turn = new V(f(f(turn.x * resistance.x) / f(f(f(referencePitch * referencePitch) * C.pitchResistance) + 1)), f(turn.y * resistance.y), f(turn.z * resistance.z));
        body.state.angularVelocity = basis.transformDirection(turn);
    }
    static pow(value, exponent) {
        return new V(f(Math.pow(value.x, exponent)), f(Math.pow(value.y, exponent)), f(Math.pow(value.z, exponent)));
    }
    static toLocal(basis, value) {
        return new V(V.dot(value, basis.right), V.dot(value, basis.forward), V.dot(value, basis.up));
    }
    getAdhesiveLimit(_contact) { return this.body.config.dynamicFriction; }
}
