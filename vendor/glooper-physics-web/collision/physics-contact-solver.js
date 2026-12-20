import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
const VELOCITY_EPSILON = 0.000001;
export class PhysicsContactResolution {
    resolved;
    appliedImpulse;
    constructor(resolved, appliedImpulse) {
        this.resolved = resolved;
        this.appliedImpulse = appliedImpulse;
    }
}
export class PhysicsSurfaceMaterial {
    restitution;
    staticFriction;
    dynamicFriction;
    constructor(restitution, staticFriction, dynamicFriction) {
        this.restitution = restitution;
        this.staticFriction = staticFriction;
        this.dynamicFriction = dynamicFriction;
    }
}
export class PhysicsContactSolver {
    constructor() { }
    static resolveStatic(body, contact, surface, world) {
        PhysicsContactSolver.markContact(body, contact.normal, world);
        PhysicsContactSolver.applyStaticPositionCorrection(body, contact, world);
        if (!body.isDynamic || body.state.isSleeping)
            return new PhysicsContactResolution(false, 0);
        const pointVelocity = body.getVelocityAtWorldPoint(contact.point);
        const normalVelocity = PhysicsVector3.dot(pointVelocity, contact.normal);
        let normalImpulse = 0;
        if (normalVelocity < 0) {
            const inverseMass = PhysicsContactSolver.effectiveInverseMass(body, contact.point, contact.normal);
            if (inverseMass > VELOCITY_EPSILON) {
                let restitution = Math.min(body.config.restitution, surface.restitution);
                if (-normalVelocity < world.restitutionVelocityThreshold)
                    restitution = 0;
                normalImpulse = -(1 + restitution) * normalVelocity / inverseMass;
                PhysicsContactSolver.applyContactImpulse(body, PhysicsVector3.multiply(contact.normal, normalImpulse), contact.point);
            }
        }
        const friction = PhysicsContactSolver.applyStaticFriction(body, contact, surface, normalImpulse);
        const applied = Math.max(normalImpulse, friction);
        return new PhysicsContactResolution(applied > VELOCITY_EPSILON, applied);
    }
    static resolveDynamic(first, second, contact, world) {
        PhysicsContactSolver.markContact(first, contact.normal, world);
        PhysicsContactSolver.markContact(second, PhysicsVector3.negate(contact.normal), world);
        PhysicsContactSolver.applyDynamicPositionCorrection(first, second, contact, world);
        const relative = PhysicsVector3.subtract(first.getVelocityAtWorldPoint(contact.point), second.getVelocityAtWorldPoint(contact.point));
        const normalVelocity = PhysicsVector3.dot(relative, contact.normal);
        let normalImpulse = 0;
        if (normalVelocity < 0) {
            const inverseMass = PhysicsContactSolver.effectiveInverseMass(first, contact.point, contact.normal) +
                PhysicsContactSolver.effectiveInverseMass(second, contact.point, contact.normal);
            if (inverseMass > VELOCITY_EPSILON) {
                let restitution = (first.config.restitution + second.config.restitution) * 0.5;
                if (-normalVelocity < world.restitutionVelocityThreshold)
                    restitution = 0;
                normalImpulse = -(1 + restitution) * normalVelocity / inverseMass;
                const impulse = PhysicsVector3.multiply(contact.normal, normalImpulse);
                PhysicsContactSolver.applyContactImpulse(first, impulse, contact.point);
                PhysicsContactSolver.applyContactImpulse(second, PhysicsVector3.negate(impulse), contact.point);
            }
        }
        const friction = PhysicsContactSolver.applyDynamicFriction(first, second, contact, normalImpulse);
        const applied = Math.max(normalImpulse, friction);
        return new PhysicsContactResolution(applied > VELOCITY_EPSILON, applied);
    }
    static applyStaticFriction(body, contact, surface, normalImpulse) {
        if (normalImpulse <= VELOCITY_EPSILON)
            return 0;
        const velocity = body.getVelocityAtWorldPoint(contact.point);
        const tangentVelocity = PhysicsVector3.subtract(velocity, PhysicsVector3.multiply(contact.normal, PhysicsVector3.dot(velocity, contact.normal)));
        if (tangentVelocity.lengthSquared() <= VELOCITY_EPSILON)
            return 0;
        const tangent = PhysicsVector3.normalize(tangentVelocity);
        const inverseMass = PhysicsContactSolver.effectiveInverseMass(body, contact.point, tangent);
        if (inverseMass <= VELOCITY_EPSILON)
            return 0;
        const desired = -PhysicsVector3.dot(velocity, tangent) / inverseMass;
        const impulse = chooseFrictionImpulse(desired, normalImpulse, geometricMean(body.config.staticFriction, surface.staticFriction), geometricMean(body.config.dynamicFriction, surface.dynamicFriction));
        PhysicsContactSolver.applyContactImpulse(body, PhysicsVector3.multiply(tangent, impulse), contact.point);
        return Math.abs(impulse);
    }
    static applyDynamicFriction(first, second, contact, normalImpulse) {
        if (normalImpulse <= VELOCITY_EPSILON)
            return 0;
        const relative = PhysicsVector3.subtract(first.getVelocityAtWorldPoint(contact.point), second.getVelocityAtWorldPoint(contact.point));
        const tangentVelocity = PhysicsVector3.subtract(relative, PhysicsVector3.multiply(contact.normal, PhysicsVector3.dot(relative, contact.normal)));
        if (tangentVelocity.lengthSquared() <= VELOCITY_EPSILON)
            return 0;
        const tangent = PhysicsVector3.normalize(tangentVelocity);
        const inverseMass = PhysicsContactSolver.effectiveInverseMass(first, contact.point, tangent) +
            PhysicsContactSolver.effectiveInverseMass(second, contact.point, tangent);
        if (inverseMass <= VELOCITY_EPSILON)
            return 0;
        const desired = -PhysicsVector3.dot(relative, tangent) / inverseMass;
        const impulse = chooseFrictionImpulse(desired, normalImpulse, geometricMean(first.config.staticFriction, second.config.staticFriction), geometricMean(first.config.dynamicFriction, second.config.dynamicFriction));
        const vector = PhysicsVector3.multiply(tangent, impulse);
        PhysicsContactSolver.applyContactImpulse(first, vector, contact.point);
        PhysicsContactSolver.applyContactImpulse(second, PhysicsVector3.negate(vector), contact.point);
        return Math.abs(impulse);
    }
    static effectiveInverseMass(body, point, direction) {
        if (!body.isDynamic)
            return 0;
        const linear = RigidBodyIntegrator.applyLinearLocks(direction, body.config.axisLocks);
        let inverseMass = PhysicsVector3.dot(linear, direction) / body.config.mass;
        const lever = PhysicsVector3.subtract(point, body.worldCenterOfMass);
        const angular = PhysicsVector3.cross(lever, direction);
        inverseMass = Math.fround(inverseMass + body.calculateAngularInverseMass(angular));
        return inverseMass;
    }
    static applyContactImpulse(body, impulse, point) {
        if (!body.isDynamic)
            return;
        const wasSleeping = body.state.isSleeping;
        const sleepTimer = body.state.sleepTimerSeconds;
        body.applyImpulseAtWorldPoint(impulse, point);
        if (!wasSleeping)
            body.state.sleepTimerSeconds = sleepTimer;
    }
    static applyStaticPositionCorrection(body, contact, world) {
        const depth = contact.penetrationDepth - world.penetrationSlop;
        if (depth <= 0 || !body.isDynamic)
            return;
        const inverse = PhysicsContactSolver.linearInverseMass(body, contact.normal);
        if (inverse <= VELOCITY_EPSILON)
            return;
        PhysicsContactSolver.translate(body, PhysicsVector3.multiply(contact.normal, depth * world.positionCorrectionPercent));
    }
    static applyDynamicPositionCorrection(first, second, contact, world) {
        const depth = contact.penetrationDepth - world.penetrationSlop;
        if (depth <= 0)
            return;
        const firstInverse = PhysicsContactSolver.linearInverseMass(first, contact.normal);
        const secondInverse = PhysicsContactSolver.linearInverseMass(second, contact.normal);
        const total = firstInverse + secondInverse;
        if (total <= VELOCITY_EPSILON)
            return;
        const correction = depth * world.positionCorrectionPercent / total;
        PhysicsContactSolver.translate(first, PhysicsVector3.multiply(contact.normal, correction * firstInverse));
        PhysicsContactSolver.translate(second, PhysicsVector3.negate(PhysicsVector3.multiply(contact.normal, correction * secondInverse)));
    }
    static markContact(body, normal, world) {
        body.state.hasContact = true;
        if (world.gravity.lengthSquared() <= VELOCITY_EPSILON)
            return;
        const upward = PhysicsVector3.normalize(PhysicsVector3.negate(world.gravity));
        if (PhysicsVector3.dot(normal, upward) < 0.5) {
            body.state.hasHitWall = true;
        }
    }
    static linearInverseMass(body, direction) {
        if (!body.isDynamic)
            return 0;
        const unlocked = RigidBodyIntegrator.applyLinearLocks(direction, body.config.axisLocks);
        return PhysicsVector3.dot(unlocked, direction) / body.config.mass;
    }
    static translate(body, translation) {
        if (translation.lengthSquared() <= VELOCITY_EPSILON)
            return;
        const wasSleeping = body.state.isSleeping;
        body.state.transform = new PhysicsTransform(PhysicsVector3.add(body.state.transform.position, translation), body.state.transform.basis);
        if (wasSleeping)
            body.wake();
    }
}
function geometricMean(first, second) {
    return Math.sqrt(Math.max(0, first * second));
}
function chooseFrictionImpulse(desired, normalImpulse, staticFriction, dynamicFriction) {
    const staticLimit = normalImpulse * staticFriction;
    if (Math.abs(desired) <= staticLimit)
        return desired;
    const dynamicLimit = normalImpulse * dynamicFriction;
    return Math.max(-dynamicLimit, Math.min(dynamicLimit, desired));
}
