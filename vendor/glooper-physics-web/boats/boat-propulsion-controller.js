import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { BoatDriveInput, BoatPropulsionConfig } from "./boat-propulsion-config.js";
import { BoatRuntimeConfig as C } from "./boat-runtime-config.js";
const f = Math.fround;
export class BoatPropulsionController {
    configuration;
    brake = 0;
    rawSteering = 0;
    gasPedalValue = 0;
    steeringAngleValue = 0;
    propellerInWaterValue = false;
    thrustNewtonsValue = 0;
    constructor(configuration) {
        this.configuration = configuration;
        if (configuration == null)
            throw new TypeError("configuration is required.");
        configuration.validate();
    }
    get gasPedal() { return this.gasPedalValue; }
    get steeringAngle() { return this.steeringAngleValue; }
    get propellerInWater() { return this.propellerInWaterValue; }
    get thrustNewtons() { return this.thrustNewtonsValue; }
    reset() {
        this.brake = this.rawSteering = this.gasPedalValue = this.steeringAngleValue = this.thrustNewtonsValue = 0;
        this.propellerInWaterValue = false;
    }
    step(body, hull, water, input, dt, buoyancyImpulse, buoyancyPoint, solidContact) {
        const config = this.configuration;
        const rate = hull.referenceStepsPerSecond;
        const time = f(dt * rate);
        this.brake = f(this.brake + f(f(input.reverse - this.brake) * f(1 - f(Math.pow(C.brakeRetention, time)))));
        if (this.brake >= C.pedalEngagementThreshold)
            this.gasPedalValue = f(-C.reverseThrottleScale * this.brake);
        else {
            this.brake = 0;
            this.gasPedalValue = input.accelerate;
        }
        this.rawSteering = f(this.rawSteering + f(f(input.steering - this.rawSteering) * Math.min(1, f(C.steeringResponse * time))));
        this.steeringAngleValue = f(f(config.steeringLockRadians * this.rawSteering) * Math.abs(this.rawSteering));
        this.propellerInWaterValue = false;
        this.thrustNewtonsValue = 0;
        const transform = body.state.transform;
        const forward = transform.basis.transformDirection(V.unitZ);
        const up = transform.basis.transformDirection(V.unitY);
        const right = transform.basis.transformDirection(V.unitX);
        const referenceVelocity = V.divide(body.state.linearVelocity, rate);
        const onWater = buoyancyImpulse > f(f(f(time * body.config.mass) * C.onWaterImpulseThreshold) * rate);
        if (!solidContact && onWater && up.y > 0 && this.gasPedalValue > C.pedalEngagementThreshold) {
            let lift = f(f(f(f(f(referenceVelocity.lengthSquared() * config.planingForce) * time) * buoyancyImpulse) * 0.5) * this.gasPedalValue);
            lift = Math.min(lift, f(f(f(f(time * config.planingLimit) * body.config.mass) / C.planingMassDivisor) * rate));
            body.applyImpulseAtWorldPoint(V.multiply(up, lift), V.subtract(buoyancyPoint, V.multiply(forward, config.planingOffset)));
        }
        if (up.y <= C.invertedUpThreshold)
            return;
        const minimum = V.subtract(hull.geometry.boundsCenter, hull.geometry.boundsHalfExtents);
        const thrustPoint = transform.transformPoint(new V(0, f(minimum.y * config.thrustVerticalMultiplier), f(minimum.z * config.thrustLongitudinalMultiplier)));
        const sample = water.trySample(thrustPoint);
        if (sample === null || f(thrustPoint.y - C.propellerDepthOffset) >= sample.height)
            return;
        this.propellerInWaterValue = true;
        let depth = f(f(sample.height - thrustPoint.y) + C.propellerDepthOffset);
        depth = Math.min(f(depth * depth), 1);
        const forwardSpeed = V.dot(referenceVelocity, forward);
        const traction = Math.max(0, Math.min(1, f(1 - f(forwardSpeed * config.tractionBias))));
        const angle = f(-traction * this.steeringAngleValue);
        const sin = f(Math.sin(angle));
        const cos = f(Math.cos(angle));
        const gas = Math.abs(this.gasPedalValue);
        if (gas >= C.minimumThrottle) {
            let force = V.multiply(transform.basis.transformDirection(new V(-sin, -Math.abs(this.steeringAngleValue), cos)), f(f(f(f(depth * this.gasPedalValue) * C.engineThrustMultiplier) * config.engineAccelerationPerReferenceStepSquared) * body.config.mass));
            if (force.y > C.verticalThrustThreshold) {
                const curve = f(C.verticalThrustCurveOffset - force.y);
                force = new V(force.x, f(f(curve * curve) + C.verticalThrustThreshold), force.z);
            }
            const impulse = V.multiply(force, f(time * rate));
            body.applyImpulseAtWorldPoint(impulse, V.subtract(thrustPoint, V.multiply(up, config.thrustApplicationHeight)));
            const side = f(-V.dot(force, right) * config.tractionMultiplier);
            body.applyAngularImpulse(V.cross(V.subtract(V.add(transform.position, up), body.worldCenterOfMass), V.multiply(right, f(f(side * time) * rate))));
            this.thrustNewtonsValue = f(impulse.length() / dt);
        }
        if (gas < C.coastThrottleThreshold) {
            let loss = Math.min(f(forwardSpeed * config.tractionLoss), f(body.config.angularMass * C.maximumCoastLossPerAngularMass));
            if (gas > C.minimumThrottle)
                loss = f(loss * f(f(C.coastThrottleOffset - gas) * C.coastLossMultiplier));
            if ((this.gasPedalValue < 0 && loss > 0) || (this.gasPedalValue > 0 && loss < 0))
                loss = -loss;
            const impulse = V.multiply(right, f(f(f(f(-sin * loss) * depth) * time) * rate));
            body.applyImpulseAtWorldPoint(impulse, thrustPoint);
            const steeringRatio = traction > C.tractionEpsilon ? f(sin / traction) : -this.steeringAngleValue;
            const rollImpulse = V.multiply(right, f(f(f(f(Math.max(time, C.minimumRollReferenceTime) * loss) * steeringRatio) * C.rollImpulseScale) * rate));
            body.applyAngularImpulse(V.cross(V.subtract(V.add(transform.position, up), body.worldCenterOfMass), rollImpulse));
        }
    }
}
