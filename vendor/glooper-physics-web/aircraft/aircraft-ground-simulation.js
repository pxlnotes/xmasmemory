import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyStaticContactResponseConfig } from "../collision/rigid-body-static-contact-response-solver.js";
import { RigidBodyDynamicContactResponseConfig } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { RigidBodyState, RigidBodyAxisLocks } from "../rigid-bodies/rigid-body-config.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { DynamicVehicle } from "../vehicles/dynamic-vehicle.js";
import { VehicleGeometryConfig, VehicleWheelConfig, VehicleWheelPosition } from "../vehicles/vehicle-geometry-config.js";
import { VehiclePhysicsConfig } from "../vehicles/vehicle-physics-config.js";
import { VehicleSuspensionSample } from "../vehicles/vehicle-suspension-sampler.js";
import { VehicleSuspensionResponseSolver, VehicleSuspensionWheelResponse } from "../vehicles/vehicle-suspension-response-solver.js";
import { RigidBodyStaticCollisionStepper, RigidBodyStaticCollisionStepConfig, RigidBodyStaticCollisionStepInput } from "../vehicles/rigid-body-static-collision-step.js";
import { AircraftRuntimeConfig as C } from "./aircraft-runtime-config.js";
const f = Math.fround;
export class AircraftGroundSimulation {
    physics;
    geometry;
    undercarriage;
    suspension;
    samples;
    responses;
    groundVelocities;
    hits;
    collision = new RigidBodyStaticCollisionStepper();
    response = new RigidBodyStaticContactResponseConfig();
    dynamicResponse = new RigidBodyDynamicContactResponseConfig();
    collisionSettings = new RigidBodyStaticCollisionStepConfig();
    wheelSpinRadians;
    wheelVerticalOffsets;
    supportedWheelsValue = 0;
    steeringAngleValue = 0;
    staticContactsValue = 0;
    get body() { return this.undercarriage.body; }
    get supportedWheels() { return this.supportedWheelsValue; }
    get steeringAngle() { return this.steeringAngleValue; }
    get staticContacts() { return this.staticContactsValue; }
    get wheelSampleCount() { return this.samples.length; }
    constructor(bodyId, physics, geometry, spawn) {
        this.physics = physics;
        this.geometry = geometry;
        physics.validate();
        geometry.validate();
        if (geometry.wheels.length === 0)
            throw new Error("Ground taxi requires imported landing-gear wheels.");
        const ground = physics.groundHandling;
        PhysicsValidation.requirePositive(ground.taxiAccelerationMetersPerSecondSquared, "taxiAccelerationMetersPerSecondSquared");
        const wheels = new Array(geometry.wheels.length);
        for (let i = 0; i < wheels.length; i++) {
            const source = geometry.wheels[i];
            const wheel = new VehicleWheelConfig();
            wheel.index = i;
            wheel.name = source.name;
            wheel.localCenter = source.localCenter;
            wheel.radius = source.radiusMeters;
            wheel.suspensionStart = source.suspensionStart;
            wheel.suspensionEnd = source.suspensionEnd;
            wheel.suspensionLineLength = V.subtract(source.suspensionEnd, source.suspensionStart).length();
            wheel.suspensionSpringLength = source.springLengthMeters;
            wheel.position = source.localCenter.z >= geometry.centerOfMass.z ? VehicleWheelPosition.frontLeft : VehicleWheelPosition.rearLeft;
            wheels[i] = wheel;
        }
        const supportGeometry = new VehicleGeometryConfig();
        supportGeometry.boundsCenter = geometry.boundsCenter;
        supportGeometry.boundsHalfExtents = geometry.boundsHalfExtents;
        supportGeometry.boundsRadius = geometry.boundsHalfExtents.length();
        supportGeometry.centerOfMass = geometry.centerOfMass;
        supportGeometry.localRightAxis = V.unitX;
        supportGeometry.localUpAxis = V.unitY;
        supportGeometry.localForwardAxis = V.unitZ;
        supportGeometry.wheels = wheels;
        supportGeometry.collisionSpheres = geometry.collisionSpheres;
        supportGeometry.collisionBoxes = geometry.collisionBoxes;
        supportGeometry.collisionTriangles = geometry.collisionTriangles;
        const supportPhysics = new VehiclePhysicsConfig();
        supportPhysics.body = physics.body;
        supportPhysics.suspensionForce = ground.suspensionForce;
        supportPhysics.suspensionDamping = ground.suspensionDamping;
        supportPhysics.suspensionFrontRearBias = ground.suspensionFrontRearBias;
        supportPhysics.suspensionResponse.referenceStepsPerSecond = physics.aerodynamics.referenceStepsPerSecond;
        const state = new RigidBodyState();
        state.transform = spawn;
        this.undercarriage = new DynamicVehicle(bodyId, supportPhysics, supportGeometry, state);
        this.suspension = new VehicleSuspensionResponseSolver(wheels.length);
        this.samples = new Array(wheels.length);
        this.responses = new Array(wheels.length);
        this.groundVelocities = new Array(wheels.length);
        this.hits = new Array(wheels.length);
        for (let i = 0; i < wheels.length; i++) {
            this.samples[i] = new VehicleSuspensionSample(V.zero, V.zero, false, V.zero, V.zero, 0, 0, 0);
            this.hits[i] = null;
            this.groundVelocities[i] = V.zero;
        }
        this.wheelSpinRadians = new Float32Array(wheels.length);
        this.wheelVerticalOffsets = new Float32Array(wheels.length);
        this.response.referenceStepsPerSecond = physics.aerodynamics.referenceStepsPerSecond;
        this.response.gravityAccelerationMagnitude = physics.gravityMetersPerSecondSquared;
        this.body.config.canSleep = false;
    }
    getWheelSample(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.samples.length)
            throw new RangeError("Invalid wheel sample index.");
        return this.samples[index];
    }
    reset() {
        this.body.reset();
        this.wheelSpinRadians.fill(0);
        this.wheelVerticalOffsets.fill(0);
        this.steeringAngleValue = 0;
        this.supportedWheelsValue = 0;
    }
    step(world, staticWorld, input, dt, aerodynamics = null) {
        PhysicsValidation.requirePositive(dt, "dt");
        const body = this.body;
        const physics = this.physics;
        const ground = physics.groundHandling;
        RigidBodyIntegrator.mergeFriction(body.state, RigidBodyAxisLocks.none);
        body.state.clearAccumulators();
        body.state.hasContact = false;
        body.state.hasHitWall = false;
        this.steeringAngleValue = f(input.yaw * ground.steeringLockRadians);
        body.applyImpulse(V.multiply(V.multiply(V.multiply(V.negate(V.unitY), physics.gravityMetersPerSecondSquared), body.config.mass), dt));
        const transform = body.state.transform;
        const up = transform.basis.transformDirection(V.unitY);
        const forward = transform.basis.transformDirection(V.unitZ);
        this.supportedWheelsValue = 0;
        for (let i = 0; i < this.samples.length; i++) {
            const wheel = this.geometry.wheels[i];
            const start = transform.transformPoint(wheel.suspensionStart);
            const end = transform.transformPoint(wheel.suspensionEnd);
            const length = V.subtract(end, start).length();
            const hit = input.landingGearExtended ? world.raycast(start, V.divide(V.subtract(end, start), length), length, 0xffffffff, body.id) : null;
            this.hits[i] = hit;
            const compression = hit !== null ? Math.max(0, Math.min(1, f(f(hit.distance - wheel.radiusMeters) / wheel.springLengthMeters))) : 1;
            this.samples[i] = new VehicleSuspensionSample(start, end, hit !== null, hit?.point ?? end, hit?.normal ?? up, hit?.surfaceId ?? 0, hit !== null ? f(hit.distance / length) : 1, compression);
            this.groundVelocities[i] = hit?.pointVelocity ?? V.zero;
            this.wheelVerticalOffsets[i] = f(ground.suspensionUpperLimitMeters - f(compression * wheel.springLengthMeters));
            if (this.samples[i].hasCurrentSupport)
                this.supportedWheelsValue++;
        }
        this.suspension.resolve(this.undercarriage, this.samples, this.responses, dt, V.unitY, false, this.groundVelocities);
        for (let i = 0; i < this.samples.length; i++) {
            const sample = this.samples[i];
            if (!sample.hasCurrentSupport)
                continue;
            const wheel = this.geometry.wheels[i];
            const normal = sample.contactNormal;
            const angle = f(this.steeringAngle * wheel.steeringMultiplier);
            let direction = V.add(V.multiply(forward, f(Math.cos(angle))), V.multiply(transform.basis.right, f(Math.sin(angle))));
            direction = V.subtract(direction, V.multiply(normal, V.dot(direction, normal)));
            if (direction.lengthSquared() < C.supportDirectionLengthSquaredEpsilon)
                continue;
            direction = V.normalize(direction);
            const right = V.normalize(V.cross(normal, direction));
            const point = sample.contactPoint;
            const relative = V.subtract(body.getVelocityAtWorldPoint(point), this.groundVelocities[i]);
            const contactBudget = f(Math.max(0, this.responses[i].springImpulse) * ground.tractionMultiplier);
            let lateral = f(-V.dot(relative, right) * this.effectiveMass(point, right));
            lateral = Math.max(-contactBudget, Math.min(contactBudget, lateral));
            const speed = V.dot(relative, direction);
            let brakeLimit = f(f(f(f(f(input.wheelBrake * wheel.brakeMultiplier) * ground.brakeDecelerationMetersPerSecondSquared) * body.config.mass) * dt) / this.samples.length);
            brakeLimit = Math.min(brakeLimit, f(Math.sqrt(Math.max(0, f(f(contactBudget * contactBudget) - f(lateral * lateral))))));
            const brake = Math.max(-brakeLimit, Math.min(brakeLimit, f(-speed * this.effectiveMass(point, direction))));
            const impulse = V.add(V.multiply(right, lateral), V.multiply(direction, brake));
            body.applyImpulseAtWorldPoint(impulse, point);
            const hit = this.hits[i];
            if (hit?.isDynamic)
                world.tryGetBody(hit.bodyId)?.applyImpulseAtWorldPoint(V.subtract(V.negate(impulse), this.responses[i].totalImpulse), point);
            this.wheelSpinRadians[i] = f(f(this.wheelSpinRadians[i] + f(f(speed * dt) / wheel.radiusMeters)) % f(f(Math.PI) * 2));
        }
        const rate = physics.aerodynamics.referenceStepsPerSecond;
        const referenceSpeed = f(V.dot(body.state.linearVelocity, forward) / rate);
        let pedal = input.throttle;
        if (aerodynamics !== null && this.supportedWheels > 0)
            pedal = Math.max(0, pedal);
        const fallOff = physics.aerodynamics.thrustFallOff;
        let referenceDemand = f(pedal - f(fallOff * referenceSpeed));
        if (aerodynamics !== null && referenceSpeed <= 0 && pedal <= 0)
            referenceDemand = Math.min(f(pedal - f(f(fallOff * C.reverseSpeedFalloffMultiplier) * referenceSpeed)), 0);
        const acceleration = f(referenceDemand * ground.taxiAccelerationMetersPerSecondSquared);
        body.applyImpulse(V.multiply(V.multiply(V.multiply(forward, acceleration), body.config.mass), dt));
        aerodynamics?.apply(body, input, dt);
        const result = this.collision.step(staticWorld, body, this.undercarriage.geometry, this.response, this.dynamicResponse, this.collisionSettings, new RigidBodyStaticCollisionStepInput(dt, true, false, false, false, false, false, false, false, false, false, true), this);
        this.staticContactsValue = result.staticContactCount;
    }
    effectiveMass(point, direction) {
        const lever = V.subtract(point, this.body.worldCenterOfMass);
        return f(1 / f(f(1 / this.body.config.mass) + f(V.cross(lever, direction).lengthSquared() / this.body.config.angularMass)));
    }
    getAdhesiveLimit(_contact) { return this.body.config.dynamicFriction; }
}
