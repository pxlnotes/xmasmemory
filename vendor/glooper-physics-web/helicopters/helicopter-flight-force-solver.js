import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { HelicopterRuntimeConfig as C } from "./helicopter-runtime-config.js";
const f = Math.fround;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export class HelicopterFlightForceSolver {
    physics;
    flight;
    rotorSpeedValue = 0;
    liftActiveValue = false;
    liftAccelerationValue = 0;
    get rotorSpeed() { return this.rotorSpeedValue; }
    get rotorFraction() { return f(this.rotorSpeed / this.flight.maximumRotorSpeed); }
    get rotorReady() { return this.rotorSpeed > this.flight.flightRotorThreshold; }
    get liftActive() { return this.liftActiveValue; }
    get liftAcceleration() { return this.liftAccelerationValue; }
    constructor(physics) {
        this.physics = physics;
        if (physics == null)
            throw new TypeError("physics is required.");
        physics.validate();
        if (physics.flight === null)
            throw new Error("Helicopter flight configuration is required.");
        this.flight = physics.flight;
    }
    reset() { this.rotorSpeedValue = 0; this.liftActiveValue = false; this.liftAccelerationValue = 0; }
    apply(body, input, supportedContacts, supportCount, dt) {
        const flight = this.flight;
        const physics = this.physics;
        const rate = physics.referenceStepsPerSecond;
        const referenceTime = f(dt * rate);
        this.rotorSpeedValue = input.engineOn ? Math.min(flight.maximumRotorSpeed, f(this.rotorSpeed + f(flight.rotorAccelerationPerReferenceStep * referenceTime))) :
            Math.max(0, f(this.rotorSpeed - f(flight.rotorDecelerationPerReferenceStep * referenceTime)));
        this.liftActiveValue = false;
        this.liftAccelerationValue = 0;
        if (input.engineOn || this.rotorSpeed > 0 || supportedContacts === 0) {
            const squaredSpeed = f(body.state.linearVelocity.lengthSquared() / f(rate * rate));
            const airRetention = flight.bodyAirResistance > C.directAirRetentionThreshold ? flight.bodyAirResistance :
                f(1 / Math.abs(f(1 + f(f(flight.bodyAirResistance * 0.5) * squaredSpeed))));
            body.state.linearVelocity = V.multiply(body.state.linearVelocity, f(Math.pow(airRetention, referenceTime)));
            body.state.angularVelocity = V.multiply(body.state.angularVelocity, f(Math.pow(flight.bodyAirResistance > C.directAirRetentionThreshold ? airRetention : flight.bodyAngularRetention, referenceTime)));
        }
        if (!this.rotorReady)
            return;
        let velocity = V.divide(body.state.linearVelocity, rate);
        const threshold = flight.groundMotionReferenceThreshold;
        const moving = Math.abs(velocity.x) > threshold || Math.abs(velocity.y) > threshold || Math.abs(velocity.z) > threshold;
        if (supportCount > 0 && supportedContacts === supportCount && input.collective <= 0 && !moving)
            return;
        body.state.linearVelocity = V.multiply(body.state.linearVelocity, f(Math.pow(flight.moveResistance, referenceTime)));
        if (!input.engineOn)
            return;
        velocity = V.divide(body.state.linearVelocity, rate);
        const basis = body.state.transform.basis;
        const right = basis.transformDirection(V.unitX);
        const up = basis.transformDirection(V.unitY);
        const forward = basis.transformDirection(V.unitZ);
        const impulseConversion = f(referenceTime * rate);
        const angularMass = body.config.angularMass;
        const collective = input.collective < 0 ? f(input.collective * flight.descendInputMultiplier) : input.collective;
        let lift = f(f(f(flight.thrust * collective) + flight.neutralLiftRatio) - f(flight.thrustFallOff * V.dot(velocity, up)));
        const altitude = f(body.state.transform.position.y - flight.altitudeReferenceHeightMeters);
        if (altitude > flight.liftAttenuationStartMeters)
            lift = f(lift * f(flight.liftAttenuationRangeMeters / f(f(altitude - flight.liftAttenuationStartMeters) + flight.liftAttenuationRangeMeters)));
        this.liftAccelerationValue = f(physics.gravityMetersPerSecondSquared * lift);
        body.applyImpulse(V.multiply(V.multiply(V.add(V.multiply(up, this.liftAcceleration), V.multiply(V.unitY, f(flight.extraWorldUpLiftRatio * physics.gravityMetersPerSecondSquared))), body.config.mass), dt));
        this.liftActiveValue = true;
        const levelRight = up.y > 0 ? clamp(right.y, -flight.levelLimit, flight.levelLimit) : (right.y < 0 ? -flight.levelLimit : flight.levelLimit);
        const levelForward = up.y > 0 ? clamp(forward.y, -flight.levelLimit, flight.levelLimit) : (forward.y < 0 ? -flight.levelLimit : flight.levelLimit);
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(up, f(f(f(-levelRight * flight.levelForce) * angularMass) * impulseConversion)), right);
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(up, f(f(f(-levelForward * flight.levelForce) * angularMass) * impulseConversion)), forward);
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(up, f(f(f(input.pitch * flight.pitch) * angularMass) * impulseConversion)), forward);
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(up, f(f(f(-input.roll * flight.roll) * angularMass) * impulseConversion)), right);
        const sideSpeed = -V.dot(velocity, right);
        const sideTerm = f(sideSpeed * Math.abs(sideSpeed));
        body.applyImpulse(V.multiply(right, f(f(f(flight.sideSlip * sideTerm) * body.config.mass) * impulseConversion)));
        const yaw = f(f(flight.yawStability * sideTerm) + f(flight.yaw * input.yaw));
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(right, f(f(yaw * angularMass) * impulseConversion)), V.negate(forward));
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(forward, f(f(f(input.yaw * flight.yaw) * angularMass) * impulseConversion)), right);
        const omega = body.state.angularVelocity;
        const pitchSpeed = V.dot(omega, right);
        const rollSpeed = V.dot(omega, forward);
        const yawSpeed = V.dot(omega, up);
        const referenceYaw = f(yawSpeed / rate);
        // Inner Math.Pow is double in the native expression; round only the outer cast.
        const yawRetention = f(Math.pow(Math.pow(flight.yawResistance, referenceTime) /
            f(1 + f(f(flight.yawSpeedResistance * referenceYaw) * referenceYaw)), referenceTime));
        body.state.angularVelocity = V.add(V.add(V.multiply(right, f(pitchSpeed * f(Math.pow(flight.pitchResistance, referenceTime)))), V.multiply(forward, f(rollSpeed * f(Math.pow(flight.rollResistance, referenceTime))))), V.multiply(up, f(yawSpeed * yawRetention)));
        const yawDelta = f(yawSpeed * f(yawRetention - 1));
        HelicopterFlightForceSolver.applyTurn(body, V.multiply(right, f(yawDelta * angularMass)), V.add(forward, body.bodyRelativeCenterOfMass));
    }
    static applyTurn(body, impulse, bodyRelativePoint) {
        body.applyAngularImpulse(V.cross(V.subtract(bodyRelativePoint, body.bodyRelativeCenterOfMass), impulse));
    }
}
