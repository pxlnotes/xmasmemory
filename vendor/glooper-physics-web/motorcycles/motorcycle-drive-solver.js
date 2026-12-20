import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsSurfaceConfig, PhysicsSurfaceCategory } from "../surfaces/physics-surface-config.js";
import { VehicleTransmissionGearConfig } from "../vehicles/vehicle-transmission-solver.js";
import { MotorcycleControlInput, MotorcycleDrivingConfig } from "./motorcycle-driving-config.js";
import { MotorcycleRuntimeConfig as C } from "./motorcycle-runtime-config.js";
const f = Math.fround;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export class MotorcycleDriveSolver {
    physics;
    config;
    gears;
    fallback = new PhysicsSurfaceConfig();
    slipping = [false, false];
    locked = [false, false];
    spinning = [false, false];
    steerInput = 0;
    gasPedalValue = 0;
    brakePedalValue = 0;
    steeringAngleValue = 0;
    leanAngleValue = 0;
    forwardSpeedValue = 0;
    gearValue = 1;
    riderActiveValue = false;
    longitudinalLeanValue = 0;
    wheelAngularSpeeds = new Float32Array(2);
    wheelRotations = new Float32Array(2);
    wheelRotationSteps = new Float32Array(2);
    get gasPedal() { return this.gasPedalValue; }
    get brakePedal() { return this.brakePedalValue; }
    get steeringAngle() { return this.steeringAngleValue; }
    get leanAngle() { return this.leanAngleValue; }
    get forwardSpeed() { return this.forwardSpeedValue; }
    get gear() { return this.gearValue; }
    get riderActive() { return this.riderActiveValue; }
    get longitudinalLean() { return this.longitudinalLeanValue; }
    constructor(physics) {
        this.physics = physics;
        if (physics.driving === null)
            throw new TypeError("Motorcycle driving config is required.");
        this.config = physics.driving;
        const config = this.config;
        config.validate();
        this.gears = new Array(config.forwardGears + 1);
        for (let i = 0; i < this.gears.length; i++)
            this.gears[i] = new VehicleTransmissionGearConfig();
        for (let i = 1; i < this.gears.length; i++) {
            const previous = this.gears[i - 1].maximumSpeed;
            const gear = this.gears[i];
            gear.maximumSpeed = f(f(i * config.maximumForwardSpeed) / config.forwardGears);
            const difference = f(gear.maximumSpeed - previous);
            gear.shiftUpSpeed = i === config.forwardGears ? config.maximumForwardSpeed : f(previous + f(difference * C.shiftUpFraction));
            if (i < config.forwardGears)
                this.gears[i + 1].shiftDownSpeed = f(previous + f(difference * C.shiftDownFraction));
        }
        this.gears[0].maximumSpeed = this.gears[0].shiftDownSpeed = -config.maximumReverseSpeed;
        this.gears[0].shiftUpSpeed = this.gears[1].shiftDownSpeed = f(-C.lowSpeedThreshold * physics.referenceStepsPerSecond);
    }
    reset() {
        this.gasPedalValue = this.brakePedalValue = this.steeringAngleValue = this.leanAngleValue = this.steerInput = this.forwardSpeedValue = 0;
        this.gearValue = 1;
        for (let i = 0; i < 2; i++) {
            this.slipping[i] = this.locked[i] = this.spinning[i] = false;
            this.wheelAngularSpeeds[i] = this.wheelRotations[i] = this.wheelRotationSteps[i] = 0;
        }
        this.longitudinalLeanValue = 0;
    }
    prepare(body, input, dt) {
        const config = this.config;
        const rate = this.physics.referenceStepsPerSecond;
        this.riderActiveValue = input.riderActive;
        const response = Math.min(1, f(f(config.inputResponse * dt) * rate));
        this.longitudinalLeanValue = f(this.longitudinalLeanValue + f(f((this.riderActive ? input.lean : 0) - this.longitudinalLeanValue) * response));
        if (config.returnWheelieOnLeanRelease && input.lean >= 0 && this.longitudinalLeanValue < 0)
            this.longitudinalLeanValue = 0;
        const shift = f(this.longitudinalLeanValue * (this.longitudinalLeanValue < 0 ? this.physics.balance.leanBackCenterOfMass : this.physics.balance.leanForwardCenterOfMass));
        body.config.centerOfMass = input.riderActive ? V.add(config.riderCenterOfMass, V.multiply(V.unitZ, shift)) :
            new V(config.riderCenterOfMass.x, this.physics.balance.unoccupiedCenterOfMassHeight, config.riderCenterOfMass.z);
        const forward = body.state.transform.basis.transformDirection(V.unitZ);
        this.forwardSpeedValue = V.dot(body.state.linearVelocity, forward);
        const demand = input.riderActive ? input.throttle : 0;
        const braking = Math.abs(this.forwardSpeed) >= f(C.lowSpeedThreshold * rate) && f(demand * this.forwardSpeed) < 0;
        this.gasPedalValue = braking ? 0 : demand;
        this.brakePedalValue = braking ? Math.abs(demand) : 0;
        const step = f(dt * rate);
        this.steerInput = f(this.steerInput + f(f((input.riderActive ? input.steering : 0) - this.steerInput) * Math.min(1, f(config.inputResponse * step))));
        this.steeringAngleValue = f(f(this.steerInput * Math.abs(this.steerInput)) * config.steeringLockRadians);
        const referenceSpeedSquared = f(body.state.linearVelocity.lengthSquared() / f(rate * rate));
        body.state.linearVelocity = V.multiply(body.state.linearVelocity, f(Math.pow(f(1 / f(1 + f(f(config.airResistance * 0.5) * referenceSpeedSquared))), step)));
        body.state.angularVelocity = V.multiply(body.state.angularVelocity, f(Math.pow(C.angularRetention, step)));
    }
    resolve(body, world, samples, hits, input, dt) {
        const config = this.config;
        const physics = this.physics;
        const front = samples[0].compression < samples[1].compression ? 0 : 1;
        const rear = samples[2].compression < samples[3].compression ? 2 : 3;
        const frontContact = samples[front].hasCurrentSupport;
        const rearContact = samples[rear].hasCurrentSupport;
        let normal = V.zero;
        for (let i = 0; i < 4; i++)
            if (samples[i].hasCurrentSupport)
                normal = V.add(normal, samples[i].contactNormal);
        normal = normal.lengthSquared() > C.normalLengthSquaredEpsilon ? V.normalize(normal) : V.unitY;
        const forward = body.state.transform.basis.transformDirection(V.unitZ);
        const rate = physics.referenceStepsPerSecond;
        const traction = f(f(C.tractionScale * config.tractionMultiplier) / 4);
        if (this.riderActive && frontContact && this.forwardSpeed > f(C.lowSpeedThreshold * rate)) {
            let steeringGrip = f(f(f(this.surface(samples[front].surfaceId).adhesiveLimit * 4) * physics.balance.speedSteering) * traction);
            const category = this.surface(samples[rear].surfaceId).category;
            if (category === PhysicsSurfaceCategory.loose || category === PhysicsSurfaceCategory.sand)
                steeringGrip = f(steeringGrip * physics.balance.slipSteering);
            let factor = f(f(Math.asin(clamp(f(f(f(steeringGrip * rate) * rate) / f(this.forwardSpeed * this.forwardSpeed)), 0, 1))) / config.steeringLockRadians);
            if (f(this.steeringAngle * this.leanAngle) > 0)
                factor = f(factor * 2);
            this.steeringAngleValue = f(this.steeringAngleValue * Math.min(1, factor));
        }
        const drive = this.transmission(this.forwardSpeed, dt);
        const before = body.state.linearVelocity;
        if (frontContact)
            this.processWheel(body, world, samples[front], hits[front], 0, rearContact, 0, f(f(f(f(this.brakePedal * config.brakeDeceleration) * dt) * 2) * config.brakeFrontBias), dt);
        if (rearContact)
            this.processWheel(body, world, samples[rear], hits[rear], 1, true, drive, input.riderActive && input.rearBrake ? f(f(C.rearBrakeImpulse * rate) * dt) :
                f(f(f(f(this.brakePedal * config.brakeDeceleration) * dt) * 2) * f(1 - config.brakeFrontBias)), dt);
        let leanTarget = 0;
        if (this.riderActive) {
            const right = V.normalize(V.cross(normal, forward));
            const sideChange = V.dot(V.subtract(body.state.linearVelocity, before), right);
            const lean = frontContact || rearContact ? f(sideChange / f(physics.gravityMetersPerSecondSquared * dt)) :
                f(f(-this.steeringAngle / config.steeringLockRadians) * 0.5);
            leanTarget = f(Math.asin(clamp(lean, -physics.balance.maximumLeanSine, physics.balance.maximumLeanSine)));
            this.balance(body, normal, frontContact, rearContact, input.lean < 0, dt);
            this.applyRiderPitch(body, frontContact, rearContact, input.rearBrake, dt);
        }
        const retention = f(Math.pow(physics.balance.leanRetention, f(dt * rate)));
        this.leanAngleValue = f(f(this.leanAngle * retention) + f(leanTarget * f(1 - retention)));
    }
    updateWheelRotations(body, geometry, samples, hits, input, dt) {
        const rate = this.physics.referenceStepsPerSecond;
        for (let wheel = 0; wheel < 2; wheel++) {
            const first = wheel * 2;
            const contact = samples[first].compression < samples[first + 1].compression ? first : first + 1;
            if (samples[contact].hasCurrentSupport) {
                const localForward = wheel === 0 ? new V(-f(Math.sin(this.steeringAngle)), 0, f(Math.cos(this.steeringAngle))) : V.unitZ;
                const forward = body.state.transform.basis.transformDirection(localForward);
                const velocity = V.subtract(body.getVelocityAtWorldPoint(samples[contact].contactPoint), hits[contact].pointVelocity);
                this.wheelAngularSpeeds[wheel] = wheel === 1 && this.locked[wheel] ? 0 : wheel === 1 && this.spinning[wheel] ?
                    f(f(Math.sign(this.gasPedal) * C.wheelSpinReferenceSpeed) * rate) : f(V.dot(forward, velocity) / geometry.wheels[wheel].radiusMeters);
            }
            else if (wheel === 1 && input.riderActive && input.rearBrake)
                this.wheelAngularSpeeds[wheel] = 0;
            else if (wheel === 1 && input.riderActive && Math.abs(this.gasPedal) > C.pedalThreshold) {
                const target = f(f(Math.sign(this.gasPedal) * C.wheelSpinReferenceSpeed) * rate);
                const change = f(f(f(C.wheelSpinAcceleration * rate) * rate) * dt);
                this.wheelAngularSpeeds[wheel] = f(this.wheelAngularSpeeds[wheel] + clamp(f(target - this.wheelAngularSpeeds[wheel]), -change, change));
            }
            else
                this.wheelAngularSpeeds[wheel] = f(this.wheelAngularSpeeds[wheel] * f(Math.pow(C.freeWheelRetention, f(rate * dt))));
            this.wheelRotationSteps[wheel] = f(this.wheelAngularSpeeds[wheel] * dt);
            this.wheelRotations[wheel] = MotorcycleDriveSolver.wrapAngle(f(this.wheelRotations[wheel] + this.wheelRotationSteps[wheel]));
        }
    }
    transmission(speed, dt) {
        const config = this.config;
        if (speed < -config.maximumReverseSpeed || speed > config.maximumForwardSpeed)
            return 0;
        for (let i = 0; i < this.gears.length; i++) {
            if (speed > this.gears[this.gear].shiftUpSpeed && this.gear < config.forwardGears && (this.gear !== 0 || this.gasPedal > 0))
                this.gearValue++;
            else if (speed < this.gears[this.gear].shiftDownSpeed && this.gear > 0 && (this.gear !== 1 || this.gasPedal < 0))
                this.gearValue--;
            else
                break;
        }
        let speedMultiplier = 1;
        let accelerationMultiplier = 1;
        if (this.gear === 0) {
            speedMultiplier = -1;
            accelerationMultiplier = config.secondGearBoost ? 2 : 1;
        }
        else if (config.forwardGears > 1) {
            const fraction = f(1 - f(f(this.gear - 1) / (config.forwardGears - 1)));
            speedMultiplier = f(f(f(3 * fraction) * fraction) + 1);
            if (config.secondGearBoost)
                accelerationMultiplier = this.gear === 1 ? (config.firstGearBoost ? 2 : C.firstGearMultiplier) : this.gear === 2 ? C.secondGearMultiplier : 1;
            else if (this.gear === 1 && config.firstGearBoost)
                accelerationMultiplier = 2;
        }
        if (Math.abs(speed) >= Math.abs(this.gears[this.gear].maximumSpeed))
            return 0;
        const target = f(this.gears[this.gear].maximumSpeed * speedMultiplier);
        return f(f(f(f(f(this.gasPedal * f(target - speed)) * config.engineAcceleration) * accelerationMultiplier) / Math.abs(target)) * dt);
    }
    processWheel(body, world, sample, hit, wheel, lateralSupport, thrust, brake, dt) {
        const config = this.config;
        const basis = body.state.transform.basis;
        const bodyRight = basis.transformDirection(V.unitX);
        const bodyForward = basis.transformDirection(V.unitZ);
        let forward = wheel === 0 ? basis.transformDirection(new V(-f(Math.sin(this.steeringAngle)), 0, f(Math.cos(this.steeringAngle)))) : bodyForward;
        forward = V.normalize(V.subtract(forward, V.multiply(sample.contactNormal, V.dot(forward, sample.contactNormal))));
        const right = V.normalize(V.cross(sample.contactNormal, forward));
        let point = sample.contactPoint;
        point = V.subtract(point, V.multiply(bodyRight, V.dot(V.subtract(point, body.state.transform.position), bodyRight)));
        const speed = V.subtract(body.getVelocityAtWorldPoint(point), hit?.pointVelocity ?? V.zero);
        const forwardSpeed = V.dot(speed, forward);
        let side = lateralSupport ? f(-V.dot(speed, right) / 2) : 0;
        const rate = this.physics.referenceStepsPerSecond;
        const surface = this.surface(sample.surfaceId);
        const bias = wheel === 0 ? f(2 * config.tractionFrontBias) : f(2 * f(1 - config.tractionFrontBias));
        let adhesion = f(f(f(f(f(f(f(surface.adhesiveLimit * surface.wetGripMultiplier) * C.adhesionScale) * config.tractionMultiplier) * rate) * rate) * dt) * bias);
        const wasSlipping = this.slipping[wheel];
        if (wasSlipping)
            adhesion = f(adhesion * config.tractionLoss);
        const braking = brake > 0;
        this.locked[wheel] = braking && brake > adhesion && Math.abs(forwardSpeed) > f(C.wheelLockSpeedThreshold * rate);
        if (braking)
            thrust = 0;
        let longitudinal;
        if (thrust !== 0) {
            longitudinal = thrust;
            side = clamp(side, -adhesion, adhesion);
        }
        else {
            longitudinal = f(-forwardSpeed / 2);
            if (!braking && this.gasPedal < C.pedalThreshold)
                brake = f(f(f(f(f(C.coastFrictionScale * config.wheelFriction) / f(body.config.mass + C.coastMassOffset)) * rate) * rate) * dt);
            if (brake <= adhesion)
                longitudinal = clamp(longitudinal, -brake, brake);
        }
        const magnitude = f(Math.sqrt(f(f(side * side) + f(longitudinal * longitudinal))));
        this.slipping[wheel] = magnitude > adhesion;
        this.spinning[wheel] = this.slipping[wheel] && !this.locked[wheel] && thrust !== 0 && Math.abs(forwardSpeed) < f(C.wheelSpinSpeedThreshold * rate);
        if (magnitude > adhesion && magnitude > 0) {
            const scale = f(f(adhesion * (wasSlipping ? 1 : config.tractionLoss)) / magnitude);
            side = f(side * scale);
            longitudinal = f(longitudinal * scale);
        }
        const velocityChange = V.add(V.multiply(forward, longitudinal), V.multiply(right, side));
        const change = velocityChange.length();
        if (change < C.velocityChangeEpsilon)
            return;
        const direction = V.divide(velocityChange, change);
        const relative = V.subtract(point, body.state.transform.position);
        const effectiveMass = f(1 / f(f(V.cross(relative, direction).lengthSquared() / body.config.angularMass) + f(1 / body.config.mass)));
        const moveImpulse = V.multiply(velocityChange, body.config.mass);
        const turnImpulse = V.multiply(velocityChange, effectiveMass);
        const lateralImpulse = V.multiply(bodyRight, V.dot(turnImpulse, bodyRight));
        body.applyImpulse(moveImpulse);
        if (wheel !== 1 || (!braking && thrust >= 0))
            body.applyAngularImpulse(V.cross(V.subtract(V.subtract(relative, body.bodyRelativeCenterOfMass), V.multiply(bodyRight, V.dot(relative, bodyRight))), V.multiply(V.subtract(turnImpulse, lateralImpulse), 2)));
        body.applyAngularImpulse(V.cross(V.subtract(V.multiply(bodyForward, V.dot(relative, bodyForward)), body.bodyRelativeCenterOfMass), lateralImpulse));
        if (hit?.isDynamic)
            world.tryGetBody(hit.bodyId)?.applyImpulseAtWorldPoint(V.negate(moveImpulse), point);
    }
    balance(body, normal, frontContact, rearContact, backwardLeanHeld, dt) {
        const config = this.config;
        const balance = this.physics.balance;
        const basis = body.state.transform.basis;
        const right = basis.transformDirection(V.unitX);
        const up = basis.transformDirection(V.unitY);
        const forward = basis.transformDirection(V.unitZ);
        const rate = this.physics.referenceStepsPerSecond;
        const step = f(dt * rate);
        const pitch = V.dot(body.state.angularVelocity, right);
        const roll = V.dot(body.state.angularVelocity, forward);
        const pitchRetention = f((frontContact ? config.pitchRetention : C.airbornePitchRetention) /
            f(1 + f(f(f((frontContact ? 1 : C.airbornePitchResistance) * pitch) * pitch) / f(rate * rate))));
        const rollRetention = f(config.rollRetention / f(1 + f(f(f(C.rollResistance * roll) * roll) / f(rate * rate))));
        body.state.angularVelocity = V.add(body.state.angularVelocity, V.add(V.multiply(V.multiply(right, pitch), f(f(Math.pow(pitchRetention, step)) - 1)), V.multiply(V.multiply(forward, roll), f(f(Math.pow(rollRetention, step)) - 1))));
        const side = clamp(V.dot(right, normal), -1, 1);
        body.applyAngularImpulse(V.multiply(V.cross(right, up), f(f(f(f(f(-config.uprightForce * side) * body.config.angularMass) * rate) * rate) * dt)));
        if (config.returnWheelieOnLeanRelease && !backwardLeanHeld && !frontContact && rearContact) {
            const elevation = f(Math.asin(clamp(V.dot(forward, normal), -1, 1)));
            if (elevation > 0) {
                const pitchSpeed = V.dot(body.state.angularVelocity, right);
                const acceleration = clamp(f(f(config.wheelieReturnSpring * elevation) - f(config.wheelieReturnDamping * pitchSpeed)), 0, config.wheelieReturnMaximumAcceleration);
                body.applyAngularImpulse(V.multiply(right, f(f(acceleration * body.config.angularMass) * dt)));
            }
            return;
        }
        const speed = Math.min(f(body.state.linearVelocity.length() / rate), C.balanceSpeedLimit);
        let error;
        let stability;
        if (!frontContact && rearContact && forward.y > 0) {
            error = f(balance.wheelieAngleSine - forward.y);
            if (error > C.balanceErrorThreshold)
                error = Math.max(f(C.balanceErrorLimit - error), 0);
            else if (error < -C.wheelieErrorThreshold)
                error = Math.min(f(-C.balanceErrorThreshold - error), 0);
            stability = f(f(balance.wheelieStability * speed) * error);
        }
        else if (frontContact && !rearContact && forward.y < 0) {
            error = f(balance.stoppieAngleSine - forward.y);
            if (error > C.balanceErrorThreshold)
                error = Math.max(f(C.balanceErrorLimit - error), 0);
            else if (error < -C.balanceErrorThreshold)
                error = Math.min(f(-C.balanceErrorLimit - error), 0);
            stability = f(f(balance.stoppieStability * speed) * error);
        }
        else
            return;
        const factor = f(f(f(f(0.5 * body.config.angularMass) * rate) * rate) * dt);
        body.applyAngularImpulse(V.multiply(V.cross(forward, up), f(stability * factor)));
        let steering = f(this.steeringAngle * balance.wheelieSteering);
        if (frontContact)
            steering = f(steering * Math.min(f(f(5 * body.state.linearVelocity.length()) / rate), 1));
        body.applyAngularImpulse(V.multiply(V.cross(forward, right), f(steering * factor)));
    }
    applyRiderPitch(body, frontContact, rearContact, rearBrake, dt) {
        const airborne = !frontContact && !rearContact;
        const backwards = this.longitudinalLean < 0;
        if (backwards ? ((this.brakePedal > 0 || rearBrake) && !airborne) : !airborne)
            return;
        let force = f(this.longitudinalLean * (backwards ? this.physics.balance.leanBackForce : this.physics.balance.leanForwardForce));
        const rate = this.physics.referenceStepsPerSecond;
        force = f(force * Math.min(f(body.state.linearVelocity.length() / rate), C.balanceSpeedLimit));
        if (backwards)
            force = f(force * f(f(this.config.rearwardThrottleInfluence * this.gasPedal) + f(1 - this.config.rearwardThrottleInfluence)));
        const forward = body.state.transform.basis.transformDirection(V.unitZ);
        const up = body.state.transform.basis.transformDirection(V.unitY);
        body.applyAngularImpulse(V.multiply(V.cross(forward, up), f(f(f(f(-force * body.config.angularMass) * rate) * rate) * dt)));
    }
    static wrapAngle(angle) {
        const pi = f(Math.PI);
        angle = f(angle % f(2 * pi));
        return angle > pi ? f(angle - f(2 * pi)) : angle < -pi ? f(angle + f(2 * pi)) : angle;
    }
    surface(id) { return id >= 0 && id < this.config.surfaces.length ? this.config.surfaces[id] ?? this.fallback : this.fallback; }
}
