import { physicsFloat, physicsId } from "../core/physics-id.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
const EPSILON = 0.000001;
const NORMAL_EPSILON = 0.0000000001;
// The canonical enum is declared by VehicleStaticCollisionQuery.cs. It is
// relocated to that matching TypeScript source in phase 28.12.
export var VehicleCollisionPrimitiveKind;
(function (VehicleCollisionPrimitiveKind) {
    VehicleCollisionPrimitiveKind[VehicleCollisionPrimitiveKind["sphere"] = 0] = "sphere";
    VehicleCollisionPrimitiveKind[VehicleCollisionPrimitiveKind["triangle"] = 1] = "triangle";
    VehicleCollisionPrimitiveKind[VehicleCollisionPrimitiveKind["box"] = 2] = "box";
})(VehicleCollisionPrimitiveKind || (VehicleCollisionPrimitiveKind = {}));
export class RigidBodyDynamicCollisionParticipant {
    body;
    disableCollisionImpulse;
    disableAngularImpulse;
    disableLinearImpulse;
    infiniteMass;
    doubleMass;
    disableVerticalImpulse;
    vehicleBody;
    category;
    constructor(body, disableCollisionImpulse, disableAngularImpulse, disableLinearImpulse, infiniteMass, doubleMass, disableVerticalImpulse, vehicleBody, category = 0) {
        this.body = body;
        this.disableCollisionImpulse = disableCollisionImpulse;
        this.disableAngularImpulse = disableAngularImpulse;
        this.disableLinearImpulse = disableLinearImpulse;
        this.infiniteMass = infiniteMass;
        this.doubleMass = doubleMass;
        this.disableVerticalImpulse = disableVerticalImpulse;
        this.vehicleBody = vehicleBody;
        this.category = category;
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
    }
}
export class RigidBodyDynamicCollisionContact {
    point;
    primarySurfaceId;
    counterpartSurfaceId;
    primaryPrimitiveKind;
    primaryPrimitiveIndex;
    primaryPieceId;
    counterpart;
    normal;
    depth;
    travelDistance;
    constructor(point, normal, depth, travelDistance, primarySurfaceId, counterpartSurfaceId, primaryPrimitiveKind, primaryPrimitiveIndex, primaryPieceId, counterpart) {
        this.point = point;
        this.primarySurfaceId = primarySurfaceId;
        this.counterpartSurfaceId = counterpartSurfaceId;
        this.primaryPrimitiveKind = primaryPrimitiveKind;
        this.primaryPrimitiveIndex = primaryPrimitiveIndex;
        this.primaryPieceId = primaryPieceId;
        this.counterpart = counterpart;
        if (!point.isFinite)
            throw new RangeError("point must be finite.");
        if (!normal.isFinite || normal.lengthSquared() <= NORMAL_EPSILON) {
            throw new RangeError("normal must be finite and non-zero.");
        }
        PhysicsValidation.requireNonNegative(depth, "depth");
        PhysicsValidation.requireNonNegative(travelDistance, "travelDistance");
        if (primarySurfaceId < 0)
            throw new RangeError("primarySurfaceId is invalid.");
        if (counterpartSurfaceId < 0)
            throw new RangeError("counterpartSurfaceId is invalid.");
        if (!Number.isInteger(primaryPrimitiveKind) ||
            primaryPrimitiveKind < VehicleCollisionPrimitiveKind.sphere ||
            primaryPrimitiveKind > VehicleCollisionPrimitiveKind.box) {
            throw new RangeError("primaryPrimitiveKind is invalid.");
        }
        if (primaryPrimitiveIndex < 0)
            throw new RangeError("primaryPrimitiveIndex is invalid.");
        if (primaryPieceId < 0)
            throw new RangeError("primaryPieceId is invalid.");
        this.normal = PhysicsVector3.normalize(normal);
        this.depth = physicsFloat(depth);
        this.travelDistance = physicsFloat(travelDistance);
    }
}
export class RigidBodyDynamicCollisionContactBuffer {
    capacity;
    contacts;
    count = 0;
    constructor(capacity) {
        this.capacity = capacity;
        if (!Number.isInteger(capacity) || capacity <= 0) {
            throw new RangeError("capacity must be positive.");
        }
        this.contacts = new Array(capacity);
    }
    reset() { this.count = 0; }
    add(contact) {
        if (this.count >= this.contacts.length) {
            throw new Error("Dynamic contact capacity was exceeded.");
        }
        this.contacts[this.count] = contact;
        this.count += 1;
    }
    getAt(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.count) {
            throw new RangeError("index is invalid.");
        }
        const contact = this.contacts[index];
        if (contact === undefined)
            throw new Error("Dynamic contact is missing.");
        return contact;
    }
}
export class RigidBodyDynamicCollisionQueryResult {
    contacts;
    requestedTravelDistance;
    travelDistance;
    travelFraction;
    constructor(requestedTravelDistance, travelDistance, travelFraction, contacts) {
        this.contacts = contacts;
        PhysicsValidation.requireNonNegative(requestedTravelDistance, "requestedTravelDistance");
        PhysicsValidation.requireNonNegative(travelDistance, "travelDistance");
        if (!PhysicsValidation.isFinite(travelFraction) || travelFraction < 0 || travelFraction > 1) {
            throw new RangeError("travelFraction is outside the unit interval.");
        }
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        this.requestedTravelDistance = physicsFloat(requestedTravelDistance);
        this.travelDistance = physicsFloat(travelDistance);
        this.travelFraction = physicsFloat(travelFraction);
    }
    get hasCollision() { return this.contacts.count > 0; }
}
export class RigidBodyDynamicContactResponseConfig {
    worldUpAxis = PhysicsVector3.unitY;
    localUpAxis = PhysicsVector3.unitY;
    vehicleVerticalNormalThreshold = Math.fround(0.7);
    vehicleVerticalImpulseScale = Math.fround(0.3);
    fixedCounterpartPrimaryMassFactor = 10;
    validate() {
        validateAxis(this.worldUpAxis, "worldUpAxis");
        validateAxis(this.localUpAxis, "localUpAxis");
        PhysicsValidation.requireFinite(this.vehicleVerticalNormalThreshold, "vehicleVerticalNormalThreshold");
        PhysicsValidation.requireNonNegative(this.vehicleVerticalImpulseScale, "vehicleVerticalImpulseScale");
        PhysicsValidation.requirePositive(this.fixedCounterpartPrimaryMassFactor, "fixedCounterpartPrimaryMassFactor");
    }
}
export class RigidBodyDynamicContactResponseResult {
    contactCount;
    acceptedContactCount;
    maximumPrimaryDamageContactIndex;
    lastCounterpartCategory;
    maximumPrimaryDamageImpulse;
    maximumCounterpartDamageImpulse;
    maximumAppliedImpulse;
    lastCounterpartBodyId;
    constructor(contactCount, acceptedContactCount, maximumPrimaryDamageImpulse, maximumCounterpartDamageImpulse, maximumAppliedImpulse, maximumPrimaryDamageContactIndex, lastCounterpartBodyId, lastCounterpartCategory) {
        this.contactCount = contactCount;
        this.acceptedContactCount = acceptedContactCount;
        this.maximumPrimaryDamageContactIndex = maximumPrimaryDamageContactIndex;
        this.lastCounterpartCategory = lastCounterpartCategory;
        this.maximumPrimaryDamageImpulse = physicsFloat(maximumPrimaryDamageImpulse);
        this.maximumCounterpartDamageImpulse = physicsFloat(maximumCounterpartDamageImpulse);
        this.maximumAppliedImpulse = physicsFloat(maximumAppliedImpulse);
        this.lastCounterpartBodyId = physicsId(lastCounterpartBodyId);
    }
}
export class RigidBodyDynamicContactResponseSolver {
    constructor() { }
    static resolve(primary, config, contacts) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (primary.disableAngularImpulse) {
            throw new Error("The primary dynamic collision body must support angular response.");
        }
        config.validate();
        if (contacts.count === 0 || !primary.body.config.enableCollision) {
            return new RigidBodyDynamicContactResponseResult(0, 0, 0, 0, 0, 0, 0n, 0);
        }
        let accepted = 0;
        let maximumPrimaryDamage = 0;
        let maximumCounterpartDamage = 0;
        let maximumAppliedImpulse = 0;
        let maximumPrimaryContactIndex = -1;
        let lastCounterpartBodyId = 0n;
        let lastCounterpartCategory = 0;
        for (let index = 0; index < contacts.count; index += 1) {
            const contact = contacts.getAt(index);
            const counterpart = contact.counterpart;
            if (!counterpart.body.config.enableCollision)
                continue;
            const collision = applyCollision(primary, counterpart, contact, config);
            if (collision === null)
                continue;
            accepted += 1;
            if (collision.primaryDamage > maximumPrimaryDamage) {
                maximumPrimaryDamage = collision.primaryDamage;
                maximumPrimaryContactIndex = index;
            }
            maximumCounterpartDamage = Math.max(maximumCounterpartDamage, collision.counterpartDamage);
            maximumAppliedImpulse = Math.max(maximumAppliedImpulse, collision.appliedImpulse);
            lastCounterpartBodyId = counterpart.body.id;
            lastCounterpartCategory = counterpart.category;
        }
        return new RigidBodyDynamicContactResponseResult(contacts.count, accepted, maximumPrimaryDamage, maximumCounterpartDamage, maximumAppliedImpulse, maximumPrimaryContactIndex, lastCounterpartBodyId, lastCounterpartCategory);
    }
}
function applyCollision(primary, counterpart, contact, config) {
    const normal = PhysicsVector3.normalize(contact.normal);
    const primaryMassFactor = getPrimaryMassFactor(primary, counterpart, config);
    const counterpartMassFactor = counterpart.doubleMass ? 2 : 1;
    return counterpart.disableAngularImpulse
        ? applyAgainstFixedRotationCounterpart(primary, counterpart, contact.point, normal, primaryMassFactor, counterpartMassFactor, config)
        : applyAgainstNormalCounterpart(primary, counterpart, contact.point, normal, primaryMassFactor, counterpartMassFactor, config);
}
function applyAgainstNormalCounterpart(primary, counterpart, contactPoint, normal, primaryMassFactor, counterpartMassFactor, config) {
    const primaryPoint = PhysicsVector3.subtract(contactPoint, primary.body.state.transform.position);
    const counterpartPoint = PhysicsVector3.subtract(contactPoint, counterpart.body.state.transform.position);
    const primaryNormalSpeed = PhysicsVector3.dot(getPointVelocity(primary, primaryPoint), normal);
    const counterpartNormalSpeed = PhysicsVector3.dot(getPointVelocity(counterpart, counterpartPoint), normal);
    const primaryCollisionMass = calculateCollisionMass(primary, primaryPoint, normal, primaryMassFactor);
    const counterpartCollisionMass = calculateCollisionMass(counterpart, counterpartPoint, normal, counterpartMassFactor);
    const sharedNormalSpeed = (counterpartCollisionMass * counterpartNormalSpeed +
        primaryCollisionMass * primaryNormalSpeed) / (counterpartCollisionMass + primaryCollisionMass);
    const primarySpeedDifference = primaryNormalSpeed - sharedNormalSpeed;
    if (primarySpeedDifference >= 0)
        return null;
    const damage = calculateDamageImpulses(primary, counterpart, primaryNormalSpeed, counterpartNormalSpeed, sharedNormalSpeed, primarySpeedDifference, primaryCollisionMass, counterpartCollisionMass);
    let primaryImpulse = PhysicsVector3.multiply(normal, damage.primary / primaryMassFactor);
    let counterpartImpulse = PhysicsVector3.multiply(normal, -damage.counterpart / counterpartMassFactor);
    const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
    if (primary.vehicleBody && !primary.body.state.hasHitWall &&
        !primary.disableCollisionImpulse &&
        PhysicsVector3.dot(normal, worldUp) < config.vehicleVerticalNormalThreshold) {
        primaryImpulse = scaleAxisComponent(primaryImpulse, worldUp, config.vehicleVerticalImpulseScale);
    }
    if (counterpart.vehicleBody && !counterpart.body.state.hasHitWall &&
        !counterpart.disableCollisionImpulse &&
        PhysicsVector3.dot(PhysicsVector3.negate(normal), worldUp) <
            config.vehicleVerticalNormalThreshold) {
        counterpartImpulse = scaleAxisComponent(counterpartImpulse, worldUp, config.vehicleVerticalImpulseScale);
    }
    if (!primary.disableCollisionImpulse) {
        applyFullImpulse(primary, primaryImpulse, primaryPoint, config);
    }
    if (!counterpart.disableCollisionImpulse) {
        applyFullImpulse(counterpart, counterpartImpulse, counterpartPoint, config);
    }
    primary.body.state.hasHitWall = true;
    counterpart.body.state.hasHitWall = true;
    return {
        primaryDamage: damage.primary,
        counterpartDamage: damage.counterpart,
        appliedImpulse: Math.max(primaryImpulse.length(), counterpartImpulse.length()),
    };
}
function applyAgainstFixedRotationCounterpart(primary, counterpart, contactPoint, normal, primaryMassFactor, counterpartMassFactor, config) {
    const primaryPoint = PhysicsVector3.subtract(contactPoint, primary.body.state.transform.position);
    const primaryNormalSpeed = PhysicsVector3.dot(getPointVelocity(primary, primaryPoint), normal);
    const counterpartNormalSpeed = PhysicsVector3.dot(counterpart.body.state.linearVelocity, normal);
    const primaryCollisionMass = calculateCollisionMass(primary, primaryPoint, normal, primaryMassFactor);
    const counterpartMass = counterpartMassFactor * counterpart.body.config.mass;
    const sharedNormalSpeed = (counterpartMass * counterpartNormalSpeed + primaryCollisionMass * primaryNormalSpeed) / (counterpartMass + primaryCollisionMass);
    const primarySpeedDifference = primaryNormalSpeed - sharedNormalSpeed;
    if (primarySpeedDifference >= 0)
        return null;
    const damage = calculateDamageImpulses(primary, counterpart, primaryNormalSpeed, counterpartNormalSpeed, sharedNormalSpeed, primarySpeedDifference, primaryCollisionMass, counterpartMass);
    let primaryImpulse = PhysicsVector3.multiply(normal, damage.primary / primaryMassFactor);
    let counterpartImpulse = PhysicsVector3.multiply(normal, -damage.counterpart / counterpartMassFactor);
    const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
    primaryImpulse = removeNegativeAxisComponent(primaryImpulse, worldUp);
    counterpartImpulse = removeNegativeAxisComponent(counterpartImpulse, worldUp);
    if (!primary.disableCollisionImpulse) {
        applyFullImpulse(primary, primaryImpulse, primaryPoint, config);
    }
    if (!counterpart.disableCollisionImpulse) {
        applyLinearImpulse(counterpart, counterpartImpulse, config);
    }
    primary.body.state.hasHitWall = true;
    counterpart.body.state.hasHitWall = true;
    return {
        primaryDamage: damage.primary,
        counterpartDamage: damage.counterpart,
        appliedImpulse: Math.max(primaryImpulse.length(), counterpartImpulse.length()),
    };
}
function calculateDamageImpulses(primary, counterpart, primaryNormalSpeed, counterpartNormalSpeed, sharedNormalSpeed, primarySpeedDifference, primaryCollisionMass, counterpartCollisionMass) {
    const elasticity = (counterpart.body.config.restitution +
        primary.body.config.restitution) * 0.5;
    const primaryElasticSpeed = primary.body.state.hasHitWall
        ? sharedNormalSpeed
        : sharedNormalSpeed - elasticity * primarySpeedDifference;
    const counterpartElasticSpeed = counterpart.body.state.hasHitWall
        ? sharedNormalSpeed
        : sharedNormalSpeed - (counterpartNormalSpeed - sharedNormalSpeed) * elasticity;
    return {
        primary: (primaryElasticSpeed - primaryNormalSpeed) * primaryCollisionMass,
        counterpart: -((counterpartElasticSpeed - counterpartNormalSpeed) * counterpartCollisionMass),
    };
}
function calculateCollisionMass(participant, relativePoint, normal, massFactor) {
    const body = participant.body;
    const transformedCenterOfMass = participant.infiniteMass
        ? PhysicsVector3.zero
        : body.state.transform.basis.transformDirection(body.config.centerOfMass);
    const lever = PhysicsVector3.subtract(relativePoint, transformedCenterOfMass);
    let inverseMass = PhysicsVector3.cross(lever, normal).lengthSquared() /
        (massFactor * body.config.angularMass);
    if (!participant.disableLinearImpulse) {
        inverseMass += 1 / (massFactor * body.config.mass);
    }
    if (!PhysicsValidation.isFinite(inverseMass) || inverseMass <= EPSILON) {
        throw new Error("Dynamic collision produced an invalid effective mass.");
    }
    return 1 / inverseMass;
}
function getPrimaryMassFactor(primary, counterpart, config) {
    if (!counterpart.disableAngularImpulse || primary.disableLinearImpulse) {
        return primary.doubleMass ? 2 : 1;
    }
    return config.fixedCounterpartPrimaryMassFactor;
}
function getPointVelocity(participant, relativePoint) {
    const body = participant.body;
    const state = body.state;
    const transformedCenterOfMass = participant.infiniteMass
        ? PhysicsVector3.zero
        : state.transform.basis.transformDirection(body.config.centerOfMass);
    const lever = PhysicsVector3.subtract(relativePoint, transformedCenterOfMass);
    return PhysicsVector3.add(PhysicsVector3.cross(PhysicsVector3.add(state.angularVelocity, state.frictionAngularVelocity), lever), PhysicsVector3.add(state.linearVelocity, state.frictionLinearVelocity));
}
function applyFullImpulse(participant, impulse, relativePoint, config) {
    const body = participant.body;
    const state = body.state;
    const bodyConfig = body.config;
    const worldUp = PhysicsVector3.normalize(config.worldUpAxis);
    const linearImpulse = participant.disableVerticalImpulse
        ? removeAxisComponent(impulse, worldUp)
        : impulse;
    if (!participant.infiniteMass && !participant.disableLinearImpulse) {
        state.linearVelocity = PhysicsVector3.add(state.linearVelocity, PhysicsVector3.divide(linearImpulse, bodyConfig.mass));
    }
    if (participant.disableAngularImpulse)
        return;
    let transformedCenterOfMass = PhysicsVector3.zero;
    let effectiveAngularMass = bodyConfig.angularMass;
    if (participant.infiniteMass) {
        const localUp = PhysicsVector3.normalize(config.localUpAxis);
        const verticalCenter = PhysicsVector3.dot(bodyConfig.centerOfMass, localUp);
        effectiveAngularMass += verticalCenter * bodyConfig.mass * verticalCenter * 0.5;
    }
    else {
        transformedCenterOfMass = state.transform.basis.transformDirection(bodyConfig.centerOfMass);
    }
    if (participant.disableLinearImpulse) {
        relativePoint = removeAxisComponent(relativePoint, worldUp);
        impulse = removeAxisComponent(impulse, worldUp);
    }
    const lever = PhysicsVector3.subtract(relativePoint, transformedCenterOfMass);
    state.angularVelocity = PhysicsVector3.add(state.angularVelocity, PhysicsVector3.divide(PhysicsVector3.cross(lever, impulse), effectiveAngularMass));
}
function applyLinearImpulse(participant, impulse, config) {
    if (participant.infiniteMass || participant.disableLinearImpulse)
        return;
    if (participant.disableVerticalImpulse) {
        impulse = removeAxisComponent(impulse, PhysicsVector3.normalize(config.worldUpAxis));
    }
    participant.body.state.linearVelocity = PhysicsVector3.add(participant.body.state.linearVelocity, PhysicsVector3.divide(impulse, participant.body.config.mass));
}
function scaleAxisComponent(value, axis, scale) {
    const component = PhysicsVector3.dot(value, axis);
    return PhysicsVector3.add(value, PhysicsVector3.multiply(axis, component * (scale - 1)));
}
function removeNegativeAxisComponent(value, axis) {
    const component = PhysicsVector3.dot(value, axis);
    return component < 0
        ? PhysicsVector3.subtract(value, PhysicsVector3.multiply(axis, component))
        : value;
}
function removeAxisComponent(value, axis) {
    return PhysicsVector3.subtract(value, PhysicsVector3.multiply(axis, PhysicsVector3.dot(value, axis)));
}
function validateAxis(axis, name) {
    if (!axis.isFinite || axis.lengthSquared() <= NORMAL_EPSILON) {
        throw new RangeError(`${name} must be finite and non-zero.`);
    }
}
