import { PhysicsBasis } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
const EPSILON = 0.0000001;
const NEAR_HALF_TURN_EPSILON = 0.0001;
export class RigidBodyTargetOrientationConfig {
    orientationStiffness = 35;
    angularVelocityDamping = 11;
    maximumAngularAcceleration = 75;
    validate() {
        PhysicsValidation.requirePositive(this.orientationStiffness, "orientationStiffness");
        PhysicsValidation.requireNonNegative(this.angularVelocityDamping, "angularVelocityDamping");
        PhysicsValidation.requirePositive(this.maximumAngularAcceleration, "maximumAngularAcceleration");
    }
}
export class RigidBodyTargetOrientationSolver {
    constructor() { }
    static apply(body, targetBasis, config) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (!targetBasis.isFinite)
            throw new RangeError("targetBasis must be finite.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        if (!body.isDynamic)
            return PhysicsVector3.zero;
        const rotationError = calculateRigidBodyRotationError(body.state.transform.basis, targetBasis);
        const angularVelocity = PhysicsVector3.add(body.state.angularVelocity, body.state.frictionAngularVelocity);
        let angularAcceleration = PhysicsVector3.subtract(PhysicsVector3.multiply(rotationError, config.orientationStiffness), PhysicsVector3.multiply(angularVelocity, config.angularVelocityDamping));
        angularAcceleration = RigidBodyTargetOrientationSolver.clampMagnitude(angularAcceleration, config.maximumAngularAcceleration);
        const torque = PhysicsVector3.multiply(angularAcceleration, body.config.angularMass);
        body.applyTorque(torque);
        return torque;
    }
    static clampMagnitude(value, maximumLength) {
        const lengthSquared = value.lengthSquared();
        const maximumSquared = maximumLength * maximumLength;
        if (lengthSquared <= maximumSquared || lengthSquared <= EPSILON)
            return value;
        return PhysicsVector3.multiply(value, maximumLength / Math.sqrt(lengthSquared));
    }
}
/** Package-internal equivalent of the native internal CalculateRotationError. */
export function calculateRigidBodyRotationError(currentBasis, targetBasis) {
    const current = currentBasis.reorthogonalize();
    const target = targetBasis.reorthogonalize();
    const sineAxis = PhysicsVector3.multiply(PhysicsVector3.add(PhysicsVector3.add(PhysicsVector3.cross(current.right, target.right), PhysicsVector3.cross(current.forward, target.forward)), PhysicsVector3.cross(current.up, target.up)), 0.5);
    const sine = sineAxis.length();
    const cosine = clamp((PhysicsVector3.dot(current.right, target.right) +
        PhysicsVector3.dot(current.forward, target.forward) +
        PhysicsVector3.dot(current.up, target.up) - 1) * 0.5, -1, 1);
    if (sine > NEAR_HALF_TURN_EPSILON) {
        return PhysicsVector3.multiply(sineAxis, Math.atan2(sine, cosine) / sine);
    }
    if (cosine >= 0)
        return PhysicsVector3.zero;
    const rightCandidate = PhysicsVector3.add(current.right, target.right);
    const forwardCandidate = PhysicsVector3.add(current.forward, target.forward);
    const upCandidate = PhysicsVector3.add(current.up, target.up);
    let axis = rightCandidate;
    let lengthSquared = rightCandidate.lengthSquared();
    const forwardLengthSquared = forwardCandidate.lengthSquared();
    if (forwardLengthSquared > lengthSquared) {
        axis = forwardCandidate;
        lengthSquared = forwardLengthSquared;
    }
    const upLengthSquared = upCandidate.lengthSquared();
    if (upLengthSquared > lengthSquared) {
        axis = upCandidate;
        lengthSquared = upLengthSquared;
    }
    return PhysicsVector3.multiply(lengthSquared > EPSILON ? PhysicsVector3.normalize(axis) : PhysicsVector3.unitY, Math.PI);
}
function clamp(value, minimum, maximum) {
    if (value < minimum)
        return minimum;
    return value > maximum ? maximum : value;
}
