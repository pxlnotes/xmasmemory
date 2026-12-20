import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyStaticContactResponseConfig } from "../collision/rigid-body-static-contact-response-solver.js";
import { RigidBodyDynamicContactResponseConfig } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { RigidBodyState, RigidBodyAxisLocks } from "../rigid-bodies/rigid-body-config.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { DynamicVehicle } from "../vehicles/dynamic-vehicle.js";
import { VehicleGeometryConfig } from "../vehicles/vehicle-geometry-config.js";
import { VehiclePhysicsConfig } from "../vehicles/vehicle-physics-config.js";
import { VehicleSuspensionSample } from "../vehicles/vehicle-suspension-sampler.js";
import { VehicleSuspensionResponseSolver, VehicleSuspensionWheelResponse } from "../vehicles/vehicle-suspension-response-solver.js";
import { RigidBodyStaticCollisionStepper, RigidBodyStaticCollisionStepConfig, RigidBodyStaticCollisionStepInput } from "../vehicles/rigid-body-static-collision-step.js";
import { MotorcyclePhysicsConfig } from "./motorcycle-physics-config.js";
import { MotorcycleGeometryConfig } from "./motorcycle-geometry-config.js";
import { MotorcycleDriveSolver } from "./motorcycle-drive-solver.js";
import { MotorcycleControlInput } from "./motorcycle-driving-config.js";
const f = Math.fround;
export class MotorcycleGroundSimulation {
    physics;
    geometry;
    supportBody;
    suspension = new VehicleSuspensionResponseSolver(4);
    responses = new Array(4);
    supportVelocities = new Array(4);
    hits = [null, null, null, null];
    collision = new RigidBodyStaticCollisionStepper();
    response = new RigidBodyStaticContactResponseConfig();
    dynamicResponse = new RigidBodyDynamicContactResponseConfig();
    collisionSettings = new RigidBodyStaticCollisionStepConfig();
    driving;
    control = new MotorcycleControlInput();
    samples = new Array(4);
    wheelVerticalOffsets = new Float32Array(2);
    supportedContactsValue = 0;
    staticContactsValue = 0;
    get body() { return this.supportBody.body; }
    get supportedContacts() { return this.supportedContactsValue; }
    get staticContacts() { return this.staticContactsValue; }
    constructor(bodyId, physics, geometry, spawn) {
        this.physics = physics;
        this.geometry = geometry;
        physics.validate();
        geometry.validate();
        this.driving = physics.driving === null ? null : new MotorcycleDriveSolver(physics);
        const col = geometry.collision;
        const adapterGeometry = new VehicleGeometryConfig();
        adapterGeometry.name = col.name;
        adapterGeometry.boundsCenter = col.boundsCenter;
        adapterGeometry.boundsHalfExtents = col.boundsHalfExtents;
        adapterGeometry.boundsRadius = col.boundsRadius;
        adapterGeometry.centerOfMass = physics.body.centerOfMass;
        adapterGeometry.localRightAxis = V.unitX;
        adapterGeometry.localUpAxis = V.unitY;
        adapterGeometry.localForwardAxis = V.unitZ;
        adapterGeometry.wheels = geometry.supportProbes;
        adapterGeometry.collisionBoxes = col.collisionBoxes;
        adapterGeometry.collisionSpheres = col.collisionSpheres;
        adapterGeometry.collisionTriangles = col.collisionTriangles;
        const adapterPhysics = new VehiclePhysicsConfig();
        adapterPhysics.body = physics.body;
        adapterPhysics.suspensionForce = physics.suspensionForce;
        adapterPhysics.suspensionDamping = physics.suspensionDamping;
        adapterPhysics.suspensionFrontRearBias = physics.suspensionFrontRearBias;
        adapterPhysics.suspensionResponse.referenceStepsPerSecond = physics.referenceStepsPerSecond;
        const state = new RigidBodyState();
        state.transform = spawn;
        this.supportBody = new DynamicVehicle(bodyId, adapterPhysics, adapterGeometry, state);
        this.response.referenceStepsPerSecond = physics.referenceStepsPerSecond;
        this.response.gravityAccelerationMagnitude = physics.gravityMetersPerSecondSquared;
        this.clearSamples();
    }
    reset() {
        this.body.reset();
        this.clearSamples();
        this.wheelVerticalOffsets.fill(0);
        this.supportedContactsValue = this.staticContactsValue = 0;
        this.driving?.reset();
    }
    clearSamples() {
        for (let i = 0; i < this.samples.length; i++)
            this.samples[i] = new VehicleSuspensionSample(V.zero, V.zero, false, V.zero, V.zero, 0, 0, 0);
    }
    step(world, staticWorld, dt) {
        PhysicsValidation.requirePositive(dt, "dt");
        const body = this.body;
        const physics = this.physics;
        RigidBodyIntegrator.mergeFriction(body.state, RigidBodyAxisLocks.none);
        body.state.clearAccumulators();
        body.state.hasContact = body.state.hasHitWall = false;
        this.driving?.prepare(body, this.control, dt);
        body.applyImpulse(V.multiply(V.multiply(V.multiply(V.negate(V.unitY), physics.gravityMetersPerSecondSquared), body.config.mass), dt));
        const transform = body.state.transform;
        const up = transform.basis.transformDirection(V.unitY);
        this.supportedContactsValue = 0;
        for (let i = 0; i < this.samples.length; i++) {
            const probe = this.geometry.supportProbes[i];
            const start = transform.transformPoint(probe.suspensionStart);
            const end = transform.transformPoint(probe.suspensionEnd);
            const length = V.subtract(end, start).length();
            const hit = world.raycast(start, V.divide(V.subtract(end, start), length), length, 0xffffffff, body.id);
            this.hits[i] = hit;
            const compression = hit !== null ? Math.max(0, Math.min(1, f(f(hit.distance - probe.radius) / probe.suspensionSpringLength))) : 1;
            this.samples[i] = new VehicleSuspensionSample(start, end, hit !== null, hit?.point ?? end, hit?.normal ?? up, hit?.surfaceId ?? 0, hit !== null ? f(hit.distance / length) : 1, compression);
            this.supportVelocities[i] = hit?.pointVelocity ?? V.zero;
            if (this.samples[i].hasCurrentSupport)
                this.supportedContactsValue++;
        }
        this.suspension.resolve(this.supportBody, this.samples, this.responses, dt, V.unitY, false, this.supportVelocities);
        for (let i = 0; i < this.samples.length; i++) {
            const hit = this.hits[i];
            if (this.responses[i].applied && hit?.isDynamic)
                world.tryGetBody(hit.bodyId)?.applyImpulseAtWorldPoint(V.negate(this.responses[i].totalImpulse), this.samples[i].contactPoint);
        }
        for (let i = 0; i < 2; i++) {
            const compression = Math.min(this.samples[i * 2].compression, this.samples[i * 2 + 1].compression);
            this.wheelVerticalOffsets[i] = f(physics.suspensionUpperLimitMeters - f(compression * f(physics.suspensionUpperLimitMeters - physics.suspensionLowerLimitMeters)));
        }
        this.driving?.resolve(body, world, this.samples, this.hits, this.control, dt);
        const result = this.collision.step(staticWorld, body, this.supportBody.geometry, this.response, this.dynamicResponse, this.collisionSettings, new RigidBodyStaticCollisionStepInput(dt, true, false, false, false, false, false, false, false, false, false, true), this);
        this.staticContactsValue = result.staticContactCount;
        this.driving?.updateWheelRotations(body, this.geometry, this.samples, this.hits, this.control, dt);
    }
    getAdhesiveLimit(_contact) { return this.body.config.dynamicFriction; }
}
