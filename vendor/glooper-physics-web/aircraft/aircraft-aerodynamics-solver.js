import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { AircraftRuntimeConfig as C } from "./aircraft-runtime-config.js";
const f = Math.fround;
export class AircraftAerodynamicsSolver {
    physics;
    tailOffset;
    liftAccelerationValue = 0;
    get liftAcceleration() { return this.liftAccelerationValue; }
    constructor(physics, geometry) {
        this.physics = physics;
        if (physics == null || geometry == null)
            throw new TypeError("Aircraft physics and geometry are required.");
        physics.validate();
        geometry.validate();
        this.tailOffset = f(geometry.boundsCenter.z - geometry.boundsHalfExtents.z);
    }
    reset() { this.liftAccelerationValue = 0; }
    apply(body, input, deltaSeconds) {
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        const a = this.physics.aerodynamics;
        const response = this.physics.flightResponse;
        const rate = a.referenceStepsPerSecond;
        const referenceTime = f(deltaSeconds * rate);
        const impulseConversion = f(referenceTime * rate);
        const basis = body.state.transform.basis;
        const right = basis.transformDirection(V.unitX);
        const up = basis.transformDirection(V.unitY);
        const forward = basis.transformDirection(V.unitZ);
        const referenceVelocity = V.divide(body.state.linearVelocity, rate);
        const forwardSpeed = V.dot(referenceVelocity, forward);
        const tail = V.multiply(forward, this.tailOffset);
        const sideSpeed = -V.dot(referenceVelocity, right);
        body.applyImpulse(V.multiply(right, f(f(f(f(a.sideSlip * sideSpeed) * Math.abs(sideSpeed)) * body.config.mass) * impulseConversion)));
        const tailSideSpeed = f(-V.dot(body.getVelocityAtBodyRelativePoint(tail), right) / rate);
        const yaw = f(f(f(a.yawStability * tailSideSpeed) * Math.abs(tailSideSpeed)) + f(f(a.yaw * input.yaw) * forwardSpeed));
        AircraftAerodynamicsSolver.applyTurn(body, V.multiply(right, f(f(yaw * body.config.angularMass) * impulseConversion)), tail);
        const roll = f(f(a.roll * input.roll) * forwardSpeed);
        AircraftAerodynamicsSolver.applyTurn(body, V.multiply(right, f(f(roll * body.config.angularMass) * impulseConversion)), up);
        let levelRight = V.cross(V.unitY, forward);
        if (up.y <= 0)
            levelRight = V.negate(levelRight);
        const rollDirection = right.y > 0 ? -1 : 1;
        const stabilize = f(f(f(a.rollStability * rollDirection) * f(1 - V.dot(right, levelRight))) * f(1 - Math.abs(forward.y)));
        AircraftAerodynamicsSolver.applyTurn(body, V.multiply(right, f(f(stabilize * body.config.angularMass) * impulseConversion)), up);
        const tailUpSpeed = f(-V.dot(body.getVelocityAtBodyRelativePoint(tail), up) / rate);
        const pitch = f(f(f(a.pitchStability * tailUpSpeed) * Math.abs(tailUpSpeed)) - f(f(a.pitch * input.pitch) * forwardSpeed));
        AircraftAerodynamicsSolver.applyTurn(body, V.multiply(up, f(f(pitch * body.config.angularMass) * impulseConversion)), tail);
        const incidence = f(V.dot(referenceVelocity, up) / Math.max(C.minimumAerodynamicSpeed, referenceVelocity.length()));
        const referenceLift = f(f(f(a.formLift - f(a.attackLift * incidence)) * forwardSpeed) * forwardSpeed);
        this.liftAccelerationValue = f(f(referenceLift * rate) * rate);
        body.applyImpulse(V.multiply(up, f(f(referenceLift * body.config.mass) * impulseConversion)));
        const omega = body.state.angularVelocity;
        const pitchSpeed = V.dot(omega, right);
        const yawSpeed = V.dot(omega, up);
        const rollSpeed = V.dot(omega, forward);
        const rollReferenceSpeed = f(rollSpeed / rate);
        const rollRetention = f(a.rollResistance / f(1 + f(f(a.rollSpeedResistance * rollReferenceSpeed) * rollReferenceSpeed)));
        body.state.angularVelocity = V.add(V.add(V.multiply(right, f(pitchSpeed * f(Math.pow(a.pitchResistance, referenceTime)))), V.multiply(up, f(yawSpeed * f(Math.pow(a.yawResistance, referenceTime))))), V.multiply(forward, f(rollSpeed * f(Math.pow(rollRetention, referenceTime)))));
        const retention = f(Math.pow(response.airRetentionPerReferenceStep, referenceTime));
        body.state.linearVelocity = V.multiply(body.state.linearVelocity, retention);
        body.state.angularVelocity = V.multiply(body.state.angularVelocity, retention);
        body.state.linearVelocity = AircraftAerodynamicsSolver.limitMagnitude(body.state.linearVelocity, f(response.maximumReferenceSpeed * rate));
        body.state.angularVelocity = AircraftAerodynamicsSolver.limitMagnitude(body.state.angularVelocity, f(response.maximumReferenceAngularSpeed * rate));
    }
    static applyTurn(body, impulse, point) {
        body.applyAngularImpulse(V.cross(V.subtract(point, body.bodyRelativeCenterOfMass), impulse));
    }
    static limitMagnitude(value, maximum) {
        const squared = value.lengthSquared();
        return squared > f(maximum * maximum) ? V.multiply(value, f(maximum / f(Math.sqrt(squared)))) : value;
    }
}
