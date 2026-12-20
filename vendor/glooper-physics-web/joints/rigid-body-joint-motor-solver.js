import { PhysicsBasis } from "../core/physics-transform.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { calculateRigidBodyRotationError } from "../rigid-bodies/rigid-body-target-orientation-solver.js";
const EPSILON = 0.000001;
export class RigidBodyJointMotorSolver {
    constructor() { }
    static apply(joint) {
        if (!joint.isMotorEnabled) {
            joint.setLastAppliedMotorTorque(PhysicsVector3.zero);
            return;
        }
        const first = joint.firstBody;
        const second = joint.secondBody;
        if (!first.isDynamic && !second.isDynamic) {
            joint.setLastAppliedMotorTorque(PhysicsVector3.zero);
            return;
        }
        const jointConfig = joint.config;
        const motorConfig = joint.motorConfig;
        const firstFrame = compose(first.state.transform.basis, jointConfig.firstLocalFrame);
        const secondFrame = compose(second.state.transform.basis, jointConfig.secondLocalFrame);
        const targetSecondFrame = compose(firstFrame, joint.motorTargetRelativeFrame);
        const rotationError = calculateRigidBodyRotationError(secondFrame, targetSecondFrame);
        const firstAngularVelocity = PhysicsVector3.add(first.state.angularVelocity, first.state.frictionAngularVelocity);
        const secondAngularVelocity = PhysicsVector3.add(second.state.angularVelocity, second.state.frictionAngularVelocity);
        const requestedRelativeAcceleration = PhysicsVector3.subtract(PhysicsVector3.multiply(rotationError, motorConfig.strength), PhysicsVector3.multiply(PhysicsVector3.subtract(secondAngularVelocity, firstAngularVelocity), motorConfig.damping));
        const accelerationLength = requestedRelativeAcceleration.length();
        if (accelerationLength <= EPSILON) {
            joint.setLastAppliedMotorTorque(PhysicsVector3.zero);
            return;
        }
        const axis = PhysicsVector3.divide(requestedRelativeAcceleration, accelerationLength);
        const effectiveInverseAngularMass = getAngularInverseMass(first, axis) +
            getAngularInverseMass(second, axis);
        if (effectiveInverseAngularMass <= EPSILON) {
            joint.setLastAppliedMotorTorque(PhysicsVector3.zero);
            return;
        }
        const torqueMagnitude = Math.min(accelerationLength / effectiveInverseAngularMass, motorConfig.maximumTorque);
        const torque = PhysicsVector3.multiply(axis, torqueMagnitude);
        if (first.isDynamic)
            first.applyTorque(PhysicsVector3.negate(torque));
        if (second.isDynamic)
            second.applyTorque(torque);
        joint.setLastAppliedMotorTorque(torque);
    }
}
function compose(parentFrame, localFrame) {
    return new PhysicsBasis(parentFrame.transformDirection(localFrame.right), parentFrame.transformDirection(localFrame.forward), parentFrame.transformDirection(localFrame.up)).reorthogonalize();
}
function getAngularInverseMass(body, axis) {
    if (!body.isDynamic)
        return 0;
    const unlockedAxis = RigidBodyIntegrator.applyAngularLocks(axis, body.config.axisLocks);
    return PhysicsVector3.dot(unlockedAxis, axis) / body.config.angularMass;
}
