import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { DynamicRigidBody } from "../rigid-bodies/dynamic-rigid-body.js";
const CONTACT_EPSILON = 0.000001;
export class RigidBodyStaticContact {
    point;
    normal;
    adhesiveImpulseLimit;
    constructor(point, normal, adhesiveImpulseLimit) {
        this.point = point;
        this.normal = normal;
        this.adhesiveImpulseLimit = adhesiveImpulseLimit;
    }
    validate() {
        if (!this.point.isFinite)
            throw new RangeError("point must be finite.");
        if (!this.normal.isFinite || this.normal.lengthSquared() <= CONTACT_EPSILON) {
            throw new RangeError("normal must be finite and non-zero.");
        }
        PhysicsValidation.requireNonNegative(this.adhesiveImpulseLimit, "adhesiveImpulseLimit");
    }
}
export class RigidBodyStaticContactResponseInput {
    deltaSeconds;
    usesCollision;
    disableCollisionForce;
    disableTurnForce;
    disableMoveForce;
    infiniteMass;
    disableVerticalForce;
    submergedInFluid;
    treatAsPlayer;
    constructor(deltaSeconds, usesCollision, disableCollisionForce, disableTurnForce, disableMoveForce, infiniteMass, disableVerticalForce, submergedInFluid, treatAsPlayer) {
        this.deltaSeconds = deltaSeconds;
        this.usesCollision = usesCollision;
        this.disableCollisionForce = disableCollisionForce;
        this.disableTurnForce = disableTurnForce;
        this.disableMoveForce = disableMoveForce;
        this.infiniteMass = infiniteMass;
        this.disableVerticalForce = disableVerticalForce;
        this.submergedInFluid = submergedInFluid;
        this.treatAsPlayer = treatAsPlayer;
    }
    validate() {
        PhysicsValidation.requireNonNegative(this.deltaSeconds, "deltaSeconds");
    }
}
export class RigidBodyStaticContactResponseResult {
    contactCount;
    acceptedContactCount;
    frictionContactCount;
    maximumDamageImpulse;
    maximumDamageContactIndex;
    averagedLinearVelocityChange;
    averagedAngularVelocityChange;
    constructor(contactCount, acceptedContactCount, frictionContactCount, maximumDamageImpulse, maximumDamageContactIndex, averagedLinearVelocityChange, averagedAngularVelocityChange) {
        this.contactCount = contactCount;
        this.acceptedContactCount = acceptedContactCount;
        this.frictionContactCount = frictionContactCount;
        this.maximumDamageImpulse = maximumDamageImpulse;
        this.maximumDamageContactIndex = maximumDamageContactIndex;
        this.averagedLinearVelocityChange = averagedLinearVelocityChange;
        this.averagedAngularVelocityChange = averagedAngularVelocityChange;
    }
}
export class RigidBodyStaticContactResponseConfig {
    referenceStepsPerSecond = 50;
    gravityAccelerationMagnitude = 20;
    worldUpAxis = PhysicsVector3.unitY;
    localUpAxis = PhysicsVector3.unitY;
    firstHorizontalAxis = PhysicsVector3.unitX;
    secondHorizontalAxis = PhysicsVector3.unitZ;
    upsideDownDotThreshold = Math.fround(-0.3);
    upsideDownSpeedLimitMultiplier = Math.fround(1.4);
    upsideDownInelasticity = Math.fround(0.95);
    lowSpeedLinearImpulseScale = Math.fround(1.2);
    angularImpulseScale = Math.fround(0.8);
    existingWallSpeedSquaredThreshold = Math.fround(0.1);
    uprightDotThreshold = Math.fround(0.3);
    lowLinearSpeedSquaredThreshold = Math.fround(0.02);
    lowAngularSpeedSquaredThreshold = Math.fround(0.01);
    stableGroundDotThreshold = Math.fround(0.707);
    nonStableFrictionScale = 150;
    playerAntiTorqueScale = Math.fround(-0.3);
    playerAntiTorqueSpeedThreshold = Math.fround(0.2);
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requireNonNegative(this.gravityAccelerationMagnitude, "gravityAccelerationMagnitude");
        validateAxis(this.worldUpAxis, "worldUpAxis");
        validateAxis(this.localUpAxis, "localUpAxis");
        validateAxis(this.firstHorizontalAxis, "firstHorizontalAxis");
        validateAxis(this.secondHorizontalAxis, "secondHorizontalAxis");
        PhysicsValidation.requireFinite(this.upsideDownDotThreshold, "upsideDownDotThreshold");
        PhysicsValidation.requireNonNegative(this.upsideDownSpeedLimitMultiplier, "upsideDownSpeedLimitMultiplier");
        PhysicsValidation.requireNonNegative(this.upsideDownInelasticity, "upsideDownInelasticity");
        PhysicsValidation.requireNonNegative(this.lowSpeedLinearImpulseScale, "lowSpeedLinearImpulseScale");
        PhysicsValidation.requireNonNegative(this.angularImpulseScale, "angularImpulseScale");
        PhysicsValidation.requireNonNegative(this.existingWallSpeedSquaredThreshold, "existingWallSpeedSquaredThreshold");
        PhysicsValidation.requireFinite(this.uprightDotThreshold, "uprightDotThreshold");
        PhysicsValidation.requireNonNegative(this.lowLinearSpeedSquaredThreshold, "lowLinearSpeedSquaredThreshold");
        PhysicsValidation.requireNonNegative(this.lowAngularSpeedSquaredThreshold, "lowAngularSpeedSquaredThreshold");
        PhysicsValidation.requireFinite(this.stableGroundDotThreshold, "stableGroundDotThreshold");
        PhysicsValidation.requireNonNegative(this.nonStableFrictionScale, "nonStableFrictionScale");
        PhysicsValidation.requireFinite(this.playerAntiTorqueScale, "playerAntiTorqueScale");
        PhysicsValidation.requireNonNegative(this.playerAntiTorqueSpeedThreshold, "playerAntiTorqueSpeedThreshold");
    }
}
export class RigidBodyStaticContactResponseSolver {
    constructor() { }
    static resolve(body, config, input, contacts, contactCount = contacts.length) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (!Number.isInteger(contactCount) || contactCount < 0 || contactCount > contacts.length) {
            throw new RangeError("contactCount is invalid.");
        }
        config.validate();
        input.validate();
        if (contactCount === 0 || !input.usesCollision) {
            return new RigidBodyStaticContactResponseResult(contactCount, 0, 0, 0, -1, PhysicsVector3.zero, PhysicsVector3.zero);
        }
        const state = body.state;
        const hadContactBeforeManifold = state.hasContact;
        state.hasHitWall = true;
        let accepted = 0;
        let frictionCount = 0;
        let maximumImpulse = 0;
        let maximumIndex = -1;
        let accumulatedLinear = PhysicsVector3.zero;
        let accumulatedAngular = PhysicsVector3.zero;
        for (let index = 0; index < contactCount; index += 1) {
            const contact = contacts[index];
            if (contact === undefined)
                continue;
            contact.validate();
            const response = this.applyCollision(body, config, input, contact);
            if (response === null)
                continue;
            accepted += 1;
            accumulatedLinear = PhysicsVector3.add(accumulatedLinear, response.linearVelocity);
            accumulatedAngular = PhysicsVector3.add(accumulatedAngular, response.angularVelocity);
            if (response.damageImpulse > maximumImpulse) {
                maximumImpulse = response.damageImpulse;
                maximumIndex = index;
            }
            if (hadContactBeforeManifold)
                continue;
            let friction = contact.adhesiveImpulseLimit / contactCount;
            const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
            const bodyUp = PhysicsVector3.normalize(state.transform.basis.transformDirection(config.localUpAxis));
            const referenceRateSquared = config.referenceStepsPerSecond * config.referenceStepsPerSecond;
            const lowSpeedUpright = PhysicsVector3.dot(bodyUp, worldUp) > config.uprightDotThreshold &&
                state.linearVelocity.lengthSquared() < config.lowLinearSpeedSquaredThreshold * referenceRateSquared &&
                state.angularVelocity.lengthSquared() < config.lowAngularSpeedSquaredThreshold * referenceRateSquared;
            const stablePlayerGroundContact = input.treatAsPlayer &&
                PhysicsVector3.dot(contact.normal, bodyUp) >= config.stableGroundDotThreshold;
            if (lowSpeedUpright)
                friction = 0;
            else if (!stablePlayerGroundContact) {
                friction = config.nonStableFrictionScale / config.referenceStepsPerSecond /
                    body.config.mass * friction * response.damageImpulse;
            }
            if (this.applyFriction(body, config, input, contact, friction)) {
                state.hasContact = true;
                frictionCount += 1;
            }
        }
        let averagedLinear = PhysicsVector3.zero;
        let averagedAngular = PhysicsVector3.zero;
        if (accepted > 0) {
            averagedLinear = PhysicsVector3.divide(accumulatedLinear, accepted);
            averagedAngular = PhysicsVector3.divide(accumulatedAngular, accepted);
            state.linearVelocity = PhysicsVector3.add(state.linearVelocity, averagedLinear);
            state.angularVelocity = PhysicsVector3.add(state.angularVelocity, averagedAngular);
            const speedThreshold = config.playerAntiTorqueSpeedThreshold * config.referenceStepsPerSecond;
            const firstAxis = PhysicsVector3.normalize(config.firstHorizontalAxis);
            const secondAxis = PhysicsVector3.normalize(config.secondHorizontalAxis);
            if (input.treatAsPlayer && !input.submergedInFluid &&
                Math.abs(PhysicsVector3.dot(state.linearVelocity, firstAxis)) > speedThreshold &&
                Math.abs(PhysicsVector3.dot(state.linearVelocity, secondAxis)) > speedThreshold) {
                const scale = config.playerAntiTorqueScale / contactCount;
                const horizontal = PhysicsVector3.add(PhysicsVector3.multiply(firstAxis, PhysicsVector3.dot(accumulatedLinear, firstAxis)), PhysicsVector3.multiply(secondAxis, PhysicsVector3.dot(accumulatedLinear, secondAxis)));
                state.frictionLinearVelocity = PhysicsVector3.add(state.frictionLinearVelocity, PhysicsVector3.multiply(horizontal, scale));
                state.frictionAngularVelocity = PhysicsVector3.add(state.frictionAngularVelocity, PhysicsVector3.multiply(accumulatedAngular, scale));
            }
        }
        return new RigidBodyStaticContactResponseResult(contactCount, accepted, frictionCount, maximumImpulse, maximumIndex, averagedLinear, averagedAngular);
    }
    static applyCollision(body, config, input, contact) {
        const normal = PhysicsVector3.normalize(contact.normal);
        const state = body.state;
        if (input.disableTurnForce) {
            const normalSpeed = PhysicsVector3.dot(state.linearVelocity, normal);
            if (normalSpeed >= 0)
                return null;
            const damageImpulse = -(normalSpeed * body.config.mass);
            this.applyMoveImpulse(body, config, input, PhysicsVector3.multiply(normal, damageImpulse));
            return { damageImpulse, linearVelocity: PhysicsVector3.zero, angularVelocity: PhysicsVector3.zero };
        }
        const relativePoint = PhysicsVector3.subtract(contact.point, state.transform.position);
        const speed = this.getSpeed(body, input, relativePoint);
        const speedAlongNormal = PhysicsVector3.dot(normal, speed);
        if (speedAlongNormal >= 0)
            return null;
        const transformedCenter = input.infiniteMass
            ? PhysicsVector3.zero
            : state.transform.basis.transformDirection(body.config.centerOfMass);
        const lever = PhysicsVector3.subtract(relativePoint, transformedCenter);
        const normalLever = PhysicsVector3.cross(lever, normal);
        const collisionMass = 1 /
            (normalLever.lengthSquared() / body.config.angularMass + 1 / body.config.mass);
        let damageImpulse;
        let useElasticity = true;
        const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
        const bodyUp = PhysicsVector3.normalize(state.transform.basis.transformDirection(config.localUpAxis));
        let moveSpeedLimit = input.deltaSeconds * config.gravityAccelerationMagnitude;
        if (!input.submergedInFluid &&
            PhysicsVector3.dot(bodyUp, worldUp) < config.upsideDownDotThreshold) {
            moveSpeedLimit *= config.upsideDownSpeedLimitMultiplier;
            const firstSpeed = Math.abs(PhysicsVector3.dot(state.linearVelocity, PhysicsVector3.normalize(config.firstHorizontalAxis)));
            const secondSpeed = Math.abs(PhysicsVector3.dot(state.linearVelocity, PhysicsVector3.normalize(config.secondHorizontalAxis)));
            const verticalSpeed = Math.abs(PhysicsVector3.dot(state.linearVelocity, worldUp));
            if (firstSpeed < moveSpeedLimit && secondSpeed < moveSpeedLimit &&
                verticalSpeed < moveSpeedLimit * 2) {
                damageImpulse = -config.upsideDownInelasticity * collisionMass * speedAlongNormal;
                useElasticity = false;
            }
            else
                damageImpulse = 0;
        }
        else
            damageImpulse = 0;
        if (useElasticity) {
            damageImpulse = -((body.config.restitution + 1) * collisionMass * speedAlongNormal);
        }
        const collisionImpulse = PhysicsVector3.multiply(normal, damageImpulse);
        if (input.disableVerticalForce || input.infiniteMass || input.disableMoveForce) {
            this.applyFullImpulse(body, config, input, collisionImpulse, relativePoint);
            return { damageImpulse, linearVelocity: PhysicsVector3.zero, angularVelocity: PhysicsVector3.zero };
        }
        let linear = PhysicsVector3.divide(collisionImpulse, body.config.mass);
        const existingWallThreshold = config.existingWallSpeedSquaredThreshold *
            config.referenceStepsPerSecond * config.referenceStepsPerSecond;
        if (!state.hasHitWall || state.linearVelocity.lengthSquared() <= existingWallThreshold) {
            linear = PhysicsVector3.multiply(linear, config.lowSpeedLinearImpulseScale);
        }
        const angular = PhysicsVector3.divide(PhysicsVector3.cross(lever, PhysicsVector3.multiply(collisionImpulse, config.angularImpulseScale)), body.config.angularMass);
        return { damageImpulse, linearVelocity: linear, angularVelocity: angular };
    }
    static applyFriction(body, config, input, contact, frictionImpulseLimit) {
        if (input.disableCollisionForce)
            return false;
        const normal = PhysicsVector3.normalize(contact.normal);
        const state = body.state;
        if (input.disableTurnForce) {
            const normalSpeed = PhysicsVector3.dot(state.linearVelocity, normal);
            const tangent = PhysicsVector3.subtract(state.linearVelocity, PhysicsVector3.multiply(normal, normalSpeed));
            const magnitude = tangent.length();
            if (magnitude <= CONTACT_EPSILON)
                return false;
            let speedChange = -magnitude;
            const frictionLimit = -(input.deltaSeconds * config.referenceStepsPerSecond /
                body.config.mass * frictionImpulseLimit);
            if (speedChange < frictionLimit)
                speedChange = frictionLimit;
            let velocityChange = PhysicsVector3.multiply(PhysicsVector3.divide(tangent, magnitude), speedChange);
            const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
            velocityChange = PhysicsVector3.subtract(velocityChange, PhysicsVector3.multiply(worldUp, PhysicsVector3.dot(velocityChange, worldUp)));
            state.frictionLinearVelocity = PhysicsVector3.add(state.frictionLinearVelocity, velocityChange);
            return true;
        }
        const relativePoint = PhysicsVector3.subtract(contact.point, state.transform.position);
        const speed = this.getSpeed(body, input, relativePoint);
        const normalSpeed = PhysicsVector3.dot(speed, normal);
        const tangent = PhysicsVector3.subtract(speed, PhysicsVector3.multiply(normal, normalSpeed));
        const magnitude = tangent.length();
        if (magnitude <= CONTACT_EPSILON)
            return false;
        const direction = PhysicsVector3.divide(tangent, magnitude);
        const center = state.transform.basis.transformDirection(body.config.centerOfMass);
        const lever = PhysicsVector3.subtract(relativePoint, center);
        const tangentLever = PhysicsVector3.cross(lever, direction);
        const effectiveMass = 1 /
            (tangentLever.lengthSquared() / body.config.angularMass + 1 / body.config.mass);
        const frictionImpulse = Math.max(-(effectiveMass * magnitude), -frictionImpulseLimit);
        this.applyFrictionImpulse(body, config, input, PhysicsVector3.multiply(direction, frictionImpulse), relativePoint);
        return true;
    }
    static getSpeed(body, input, relativePoint) {
        const state = body.state;
        const center = input.infiniteMass
            ? PhysicsVector3.zero
            : state.transform.basis.transformDirection(body.config.centerOfMass);
        return PhysicsVector3.add(PhysicsVector3.cross(PhysicsVector3.add(state.angularVelocity, state.frictionAngularVelocity), PhysicsVector3.subtract(relativePoint, center)), PhysicsVector3.add(state.linearVelocity, state.frictionLinearVelocity));
    }
    static applyMoveImpulse(body, config, input, source) {
        if (input.infiniteMass || input.disableMoveForce)
            return;
        const impulse = input.disableVerticalForce
            ? removeAxisComponent(source, config.worldUpAxis)
            : source;
        body.state.linearVelocity = PhysicsVector3.add(body.state.linearVelocity, PhysicsVector3.divide(impulse, body.config.mass));
    }
    static applyFullImpulse(body, config, input, source, sourceRelativePoint) {
        let impulse = source;
        let relativePoint = sourceRelativePoint;
        const state = body.state;
        const linearImpulse = input.disableVerticalForce
            ? removeAxisComponent(impulse, config.worldUpAxis)
            : impulse;
        if (!input.infiniteMass && !input.disableMoveForce) {
            state.linearVelocity = PhysicsVector3.add(state.linearVelocity, PhysicsVector3.divide(linearImpulse, body.config.mass));
        }
        if (input.disableTurnForce)
            return;
        let center = PhysicsVector3.zero;
        let angularMass = body.config.angularMass;
        if (input.infiniteMass) {
            const verticalCenter = PhysicsVector3.dot(body.config.centerOfMass, PhysicsVector3.normalize(config.localUpAxis));
            angularMass += verticalCenter * body.config.mass * verticalCenter * 0.5;
        }
        else
            center = state.transform.basis.transformDirection(body.config.centerOfMass);
        if (input.disableMoveForce) {
            relativePoint = removeAxisComponent(relativePoint, config.worldUpAxis);
            impulse = removeAxisComponent(impulse, config.worldUpAxis);
        }
        state.angularVelocity = PhysicsVector3.add(state.angularVelocity, PhysicsVector3.divide(PhysicsVector3.cross(PhysicsVector3.subtract(relativePoint, center), impulse), angularMass));
    }
    static applyFrictionImpulse(body, config, input, source, sourceRelativePoint) {
        let impulse = source;
        let relativePoint = sourceRelativePoint;
        const state = body.state;
        const linearImpulse = input.disableVerticalForce
            ? removeAxisComponent(impulse, config.worldUpAxis)
            : impulse;
        if (!input.infiniteMass && !input.disableMoveForce) {
            state.frictionLinearVelocity = PhysicsVector3.add(state.frictionLinearVelocity, PhysicsVector3.divide(linearImpulse, body.config.mass));
        }
        if (input.disableTurnForce)
            return;
        let center = PhysicsVector3.zero;
        let angularMass = body.config.angularMass;
        if (input.infiniteMass) {
            const verticalCenter = PhysicsVector3.dot(body.config.centerOfMass, PhysicsVector3.normalize(config.localUpAxis));
            angularMass += verticalCenter * body.config.mass * verticalCenter * 0.5;
        }
        else
            center = state.transform.basis.transformDirection(body.config.centerOfMass);
        if (input.disableMoveForce) {
            relativePoint = removeAxisComponent(relativePoint, config.worldUpAxis);
            impulse = removeAxisComponent(impulse, config.worldUpAxis);
        }
        state.frictionAngularVelocity = PhysicsVector3.add(state.frictionAngularVelocity, PhysicsVector3.divide(PhysicsVector3.cross(PhysicsVector3.subtract(relativePoint, center), impulse), angularMass));
    }
}
function removeAxisComponent(value, axis) {
    const normalized = PhysicsVector3.normalize(axis);
    return PhysicsVector3.subtract(value, PhysicsVector3.multiply(normalized, PhysicsVector3.dot(value, normalized)));
}
function validateAxis(axis, parameterName) {
    if (!axis.isFinite || axis.lengthSquared() <= 0.0000001) {
        throw new RangeError(`${parameterName} must be finite and non-zero.`);
    }
}
