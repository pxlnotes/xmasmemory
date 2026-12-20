import { PhysicsBasis, PhysicsTransform } from "../core/physics-transform.js";
import { PHYSICS_NUMERIC_CONTRACT } from "../core/physics-id.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { RigidBodyJointAngularConstraintMode } from "./rigid-body-joint-angular-constraint-mode.js";
const JOINT_EPSILON = 0.000001;
const JOINT_ANCHOR_SLOP = 0.00025;
const JOINT_ANCHOR_CORRECTION = 0.42;
const JOINT_ANGULAR_SLOP = 0.0015;
const JOINT_ANGULAR_CORRECTION = 0.32;
export class RigidBodyJointSolver {
    constructor() { }
    static solve(joint) {
        if (!joint.firstBody.isDynamic && !joint.secondBody.isDynamic)
            return;
        RigidBodyJointSolver.solveAnchors(joint);
        RigidBodyJointSolver.solveAngularConstraint(joint);
    }
    static solveAnchors(joint) {
        const firstPoint = joint.getFirstWorldAnchor();
        const secondPoint = joint.getSecondWorldAnchor();
        const error = PhysicsVector3.subtract(secondPoint, firstPoint);
        if (error.lengthSquared() > JOINT_ANCHOR_SLOP * JOINT_ANCHOR_SLOP) {
            const firstInverse = RigidBodyJointSolver.linearInverseMass(joint.firstBody);
            const secondInverse = RigidBodyJointSolver.linearInverseMass(joint.secondBody);
            const totalInverse = firstInverse + secondInverse;
            if (totalInverse > JOINT_EPSILON) {
                const correction = PhysicsVector3.multiply(error, JOINT_ANCHOR_CORRECTION);
                RigidBodyJointSolver.translate(joint.firstBody, PhysicsVector3.multiply(correction, firstInverse / totalInverse));
                RigidBodyJointSolver.translate(joint.secondBody, PhysicsVector3.multiply(correction, -secondInverse / totalInverse));
            }
        }
        const correctedFirstPoint = joint.getFirstWorldAnchor();
        const correctedSecondPoint = joint.getSecondWorldAnchor();
        const relativeVelocity = PhysicsVector3.subtract(joint.secondBody.getVelocityAtWorldPoint(correctedSecondPoint), joint.firstBody.getVelocityAtWorldPoint(correctedFirstPoint));
        RigidBodyJointSolver.solveAnchorAxis(joint, correctedFirstPoint, correctedSecondPoint, PhysicsVector3.unitX, relativeVelocity);
        RigidBodyJointSolver.solveAnchorAxis(joint, correctedFirstPoint, correctedSecondPoint, PhysicsVector3.unitY, relativeVelocity);
        RigidBodyJointSolver.solveAnchorAxis(joint, correctedFirstPoint, correctedSecondPoint, PhysicsVector3.unitZ, relativeVelocity);
    }
    static solveAnchorAxis(joint, firstPoint, secondPoint, axis, relativeVelocity) {
        const velocity = PhysicsVector3.dot(relativeVelocity, axis);
        if (Math.abs(velocity) <= JOINT_EPSILON)
            return;
        const inverseMass = RigidBodyJointSolver.effectiveInverseMass(joint.firstBody, firstPoint, axis) +
            RigidBodyJointSolver.effectiveInverseMass(joint.secondBody, secondPoint, axis);
        if (inverseMass <= JOINT_EPSILON)
            return;
        const impulse = PhysicsVector3.multiply(axis, velocity / inverseMass);
        RigidBodyJointSolver.applyImpulseAtPoint(joint.firstBody, impulse, firstPoint);
        RigidBodyJointSolver.applyImpulseAtPoint(joint.secondBody, PhysicsVector3.negate(impulse), secondPoint);
    }
    static solveAngularConstraint(joint) {
        RigidBodyJointSolver.limitRelativeAngularSpeed(joint);
        const firstFrame = combineBasis(joint.firstBody.state.transform.basis, joint.config.firstLocalFrame);
        const secondFrame = combineBasis(joint.secondBody.state.transform.basis, joint.config.secondLocalFrame);
        if (joint.config.angularConstraintMode === RigidBodyJointAngularConstraintMode.hingeAroundFrameZ) {
            RigidBodyJointSolver.solveHinge(joint, firstFrame, secondFrame);
            return;
        }
        if (joint.config.angularConstraintMode ===
            RigidBodyJointAngularConstraintMode.swingConeAroundFrameY) {
            RigidBodyJointSolver.solveSwingCone(joint, firstFrame, secondFrame);
            return;
        }
        const angles = RigidBodyJointSolver.extractRelativeAngles(firstFrame, secondFrame);
        RigidBodyJointSolver.solveAngularAxis(joint, firstFrame.right, angles.x, joint.config.minimumAnglesRadians.x, joint.config.maximumAnglesRadians.x);
        RigidBodyJointSolver.solveAngularAxis(joint, firstFrame.forward, angles.y, joint.config.minimumAnglesRadians.y, joint.config.maximumAnglesRadians.y);
        RigidBodyJointSolver.solveAngularAxis(joint, firstFrame.up, angles.z, joint.config.minimumAnglesRadians.z, joint.config.maximumAnglesRadians.z);
    }
    static limitRelativeAngularSpeed(joint) {
        const maximum = joint.config.maximumRelativeAngularSpeedRadiansPerSecond;
        if (maximum === PHYSICS_NUMERIC_CONTRACT.floatMaximum)
            return;
        const relative = PhysicsVector3.subtract(joint.secondBody.state.angularVelocity, joint.firstBody.state.angularVelocity);
        const speed = relative.length();
        if (speed <= maximum || speed <= JOINT_EPSILON)
            return;
        const axis = PhysicsVector3.divide(relative, speed);
        const firstInverse = RigidBodyJointSolver.angularInverseMass(joint.firstBody, axis);
        const secondInverse = RigidBodyJointSolver.angularInverseMass(joint.secondBody, axis);
        const totalInverse = firstInverse + secondInverse;
        if (totalInverse <= JOINT_EPSILON)
            return;
        const correction = PhysicsVector3.multiply(axis, speed - maximum);
        RigidBodyJointSolver.applyAngularVelocity(joint.firstBody, PhysicsVector3.multiply(correction, firstInverse / totalInverse));
        RigidBodyJointSolver.applyAngularVelocity(joint.secondBody, PhysicsVector3.multiply(correction, -secondInverse / totalInverse));
    }
    static solveSwingCone(joint, firstFrame, secondFrame) {
        const firstAxis = PhysicsVector3.normalize(firstFrame.forward);
        const secondAxis = PhysicsVector3.normalize(secondFrame.forward);
        const swingAngle = Math.acos(Math.max(-1, Math.min(1, PhysicsVector3.dot(firstAxis, secondAxis))));
        let swingAxis = PhysicsVector3.cross(firstAxis, secondAxis);
        swingAxis = swingAxis.lengthSquared() <= JOINT_EPSILON
            ? firstFrame.right : PhysicsVector3.normalize(swingAxis);
        RigidBodyJointSolver.solveAngularAxis(joint, swingAxis, swingAngle, 0, joint.config.maximumSwingAngleRadians);
        const correctedFirst = combineBasis(joint.firstBody.state.transform.basis, joint.config.firstLocalFrame);
        const correctedSecond = combineBasis(joint.secondBody.state.transform.basis, joint.config.secondLocalFrame);
        const twistAxis = PhysicsVector3.normalize(correctedFirst.forward);
        const firstReference = RigidBodyJointSolver.normalizePerpendicular(correctedFirst.up, twistAxis, correctedFirst.right);
        const secondReference = RigidBodyJointSolver.normalizePerpendicular(correctedSecond.up, twistAxis, correctedSecond.right);
        const twistAngle = Math.atan2(PhysicsVector3.dot(twistAxis, PhysicsVector3.cross(firstReference, secondReference)), PhysicsVector3.dot(firstReference, secondReference));
        RigidBodyJointSolver.solveAngularAxis(joint, twistAxis, twistAngle, joint.config.minimumAnglesRadians.y, joint.config.maximumAnglesRadians.y);
    }
    static solveHinge(joint, firstFrame, secondFrame) {
        const firstAxis = PhysicsVector3.normalize(firstFrame.up);
        const secondAxis = PhysicsVector3.normalize(secondFrame.up);
        let alignmentAxis = PhysicsVector3.cross(firstAxis, secondAxis);
        const alignmentSine = alignmentAxis.length();
        const alignmentCosine = Math.max(-1, Math.min(1, PhysicsVector3.dot(firstAxis, secondAxis)));
        let alignmentAngle = 0;
        if (alignmentSine > JOINT_EPSILON) {
            alignmentAxis = PhysicsVector3.divide(alignmentAxis, alignmentSine);
            alignmentAngle = Math.atan2(alignmentSine, alignmentCosine);
        }
        else if (alignmentCosine < 0) {
            alignmentAxis = PhysicsVector3.normalize(firstFrame.right);
            alignmentAngle = Math.PI;
        }
        RigidBodyJointSolver.applyAngularPositionCorrection(joint, alignmentAxis, alignmentAngle);
        RigidBodyJointSolver.cancelRelativeAngularVelocity(joint, firstFrame.right);
        RigidBodyJointSolver.cancelRelativeAngularVelocity(joint, firstFrame.forward);
        const correctedFirst = combineBasis(joint.firstBody.state.transform.basis, joint.config.firstLocalFrame);
        const correctedSecond = combineBasis(joint.secondBody.state.transform.basis, joint.config.secondLocalFrame);
        const hingeAxis = PhysicsVector3.normalize(correctedFirst.up);
        const firstReference = RigidBodyJointSolver.normalizePerpendicular(correctedFirst.right, hingeAxis, correctedFirst.forward);
        const secondReference = RigidBodyJointSolver.normalizePerpendicular(correctedSecond.right, hingeAxis, correctedSecond.forward);
        const hingeAngle = Math.atan2(PhysicsVector3.dot(hingeAxis, PhysicsVector3.cross(firstReference, secondReference)), PhysicsVector3.dot(firstReference, secondReference));
        RigidBodyJointSolver.solveAngularAxis(joint, hingeAxis, hingeAngle, joint.config.minimumAnglesRadians.z, joint.config.maximumAnglesRadians.z);
    }
    static solveAngularAxis(joint, worldAxis, angle, minimum, maximum) {
        const target = Math.max(minimum, Math.min(maximum, angle));
        const violation = wrapAngle(angle - target);
        if (Math.abs(violation) <= JOINT_ANGULAR_SLOP)
            return;
        const axis = PhysicsVector3.normalize(worldAxis);
        const firstInverse = RigidBodyJointSolver.angularInverseMass(joint.firstBody, axis);
        const secondInverse = RigidBodyJointSolver.angularInverseMass(joint.secondBody, axis);
        const totalInverse = firstInverse + secondInverse;
        if (totalInverse <= JOINT_EPSILON)
            return;
        const correction = violation * JOINT_ANGULAR_CORRECTION;
        RigidBodyJointSolver.rotate(joint.firstBody, axis, correction * firstInverse / totalInverse);
        RigidBodyJointSolver.rotate(joint.secondBody, axis, -correction * secondInverse / totalInverse);
        const relativeVelocity = PhysicsVector3.dot(PhysicsVector3.subtract(joint.secondBody.state.angularVelocity, joint.firstBody.state.angularVelocity), axis);
        if (violation * relativeVelocity <= 0)
            return;
        const angularCorrection = PhysicsVector3.multiply(axis, relativeVelocity);
        RigidBodyJointSolver.applyAngularVelocity(joint.firstBody, PhysicsVector3.multiply(angularCorrection, firstInverse / totalInverse));
        RigidBodyJointSolver.applyAngularVelocity(joint.secondBody, PhysicsVector3.multiply(angularCorrection, -secondInverse / totalInverse));
    }
    static applyAngularPositionCorrection(joint, worldAxis, violation) {
        if (Math.abs(violation) <= JOINT_ANGULAR_SLOP ||
            worldAxis.lengthSquared() <= JOINT_EPSILON)
            return;
        const axis = PhysicsVector3.normalize(worldAxis);
        const firstInverse = RigidBodyJointSolver.angularInverseMass(joint.firstBody, axis);
        const secondInverse = RigidBodyJointSolver.angularInverseMass(joint.secondBody, axis);
        const totalInverse = firstInverse + secondInverse;
        if (totalInverse <= JOINT_EPSILON)
            return;
        const correction = violation * JOINT_ANGULAR_CORRECTION;
        RigidBodyJointSolver.rotate(joint.firstBody, axis, correction * firstInverse / totalInverse);
        RigidBodyJointSolver.rotate(joint.secondBody, axis, -correction * secondInverse / totalInverse);
    }
    static cancelRelativeAngularVelocity(joint, worldAxis) {
        const axis = PhysicsVector3.normalize(worldAxis);
        const firstInverse = RigidBodyJointSolver.angularInverseMass(joint.firstBody, axis);
        const secondInverse = RigidBodyJointSolver.angularInverseMass(joint.secondBody, axis);
        const totalInverse = firstInverse + secondInverse;
        if (totalInverse <= JOINT_EPSILON)
            return;
        const relativeVelocity = PhysicsVector3.dot(PhysicsVector3.subtract(joint.secondBody.state.angularVelocity, joint.firstBody.state.angularVelocity), axis);
        if (Math.abs(relativeVelocity) <= JOINT_EPSILON)
            return;
        const correction = PhysicsVector3.multiply(axis, relativeVelocity);
        RigidBodyJointSolver.applyAngularVelocity(joint.firstBody, PhysicsVector3.multiply(correction, firstInverse / totalInverse));
        RigidBodyJointSolver.applyAngularVelocity(joint.secondBody, PhysicsVector3.multiply(correction, -secondInverse / totalInverse));
    }
    static normalizePerpendicular(value, normal, fallback) {
        let projected = PhysicsVector3.subtract(value, PhysicsVector3.multiply(normal, PhysicsVector3.dot(value, normal)));
        if (projected.lengthSquared() <= JOINT_EPSILON) {
            projected = PhysicsVector3.subtract(fallback, PhysicsVector3.multiply(normal, PhysicsVector3.dot(fallback, normal)));
        }
        return PhysicsVector3.normalize(projected);
    }
    static extractRelativeAngles(first, second) {
        const m00 = PhysicsVector3.dot(first.right, second.right);
        const m10 = PhysicsVector3.dot(first.forward, second.right);
        const m20 = PhysicsVector3.dot(first.up, second.right);
        const m11 = PhysicsVector3.dot(first.forward, second.forward);
        const m12 = PhysicsVector3.dot(first.forward, second.up);
        const m21 = PhysicsVector3.dot(first.up, second.forward);
        const m22 = PhysicsVector3.dot(first.up, second.up);
        const horizontal = Math.sqrt(m00 * m00 + m10 * m10);
        const y = Math.atan2(-m20, horizontal);
        if (horizontal > JOINT_EPSILON) {
            return new PhysicsVector3(Math.atan2(m21, m22), y, Math.atan2(m10, m00));
        }
        return new PhysicsVector3(Math.atan2(-m12, m11), y, 0);
    }
    static linearInverseMass(body) {
        return body.isDynamic ? 1 / body.config.mass : 0;
    }
    static angularInverseMass(body, axis) {
        if (!body.isDynamic)
            return 0;
        const unlocked = RigidBodyIntegrator.applyAngularLocks(axis, body.config.axisLocks);
        return PhysicsVector3.dot(unlocked, axis) / body.config.angularMass;
    }
    static effectiveInverseMass(body, point, direction) {
        if (!body.isDynamic)
            return 0;
        const linearDirection = RigidBodyIntegrator.applyLinearLocks(direction, body.config.axisLocks);
        let inverseMass = PhysicsVector3.dot(linearDirection, direction) /
            body.config.mass;
        const lever = PhysicsVector3.subtract(point, body.worldCenterOfMass);
        const angularDirection = PhysicsVector3.cross(lever, direction);
        const unlockedAngular = RigidBodyIntegrator.applyAngularLocks(angularDirection, body.config.axisLocks);
        inverseMass += PhysicsVector3.dot(unlockedAngular, angularDirection) /
            body.config.angularMass;
        return inverseMass;
    }
    static translate(body, translation) {
        if (!body.isDynamic || translation.lengthSquared() <= JOINT_EPSILON)
            return;
        body.state.transform = new PhysicsTransform(PhysicsVector3.add(body.state.transform.position, translation), body.state.transform.basis);
        body.wake();
    }
    static rotate(body, axis, angle) {
        if (!body.isDynamic || Math.abs(angle) <= JOINT_EPSILON)
            return;
        const basis = body.state.transform.basis;
        body.state.transform = new PhysicsTransform(body.state.transform.position, new PhysicsBasis(rotateDirection(basis.right, axis, angle), rotateDirection(basis.forward, axis, angle), rotateDirection(basis.up, axis, angle)).reorthogonalize());
        body.wake();
    }
    static applyImpulseAtPoint(body, impulse, point) {
        if (body.isDynamic && impulse.lengthSquared() > JOINT_EPSILON) {
            body.applyImpulseAtWorldPoint(impulse, point);
        }
    }
    static applyAngularVelocity(body, delta) {
        if (!body.isDynamic || delta.lengthSquared() <= JOINT_EPSILON)
            return;
        body.state.angularVelocity = RigidBodyIntegrator.applyAngularLocks(PhysicsVector3.add(body.state.angularVelocity, delta), body.config.axisLocks);
        body.wake();
    }
}
function combineBasis(parent, local) {
    return new PhysicsBasis(parent.transformDirection(local.right), parent.transformDirection(local.forward), parent.transformDirection(local.up)).reorthogonalize();
}
function rotateDirection(value, axis, angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    return PhysicsVector3.add(PhysicsVector3.add(PhysicsVector3.multiply(value, cosine), PhysicsVector3.multiply(PhysicsVector3.cross(axis, value), sine)), PhysicsVector3.multiply(axis, PhysicsVector3.dot(axis, value) * (1 - cosine)));
}
function wrapAngle(angle) {
    const twoPi = Math.PI * 2;
    while (angle > Math.PI)
        angle -= twoPi;
    while (angle < -Math.PI)
        angle += twoPi;
    return angle;
}
