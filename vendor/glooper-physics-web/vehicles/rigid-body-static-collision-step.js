import { RigidBodyDynamicCollisionContact, RigidBodyDynamicCollisionParticipant, RigidBodyDynamicCollisionQueryResult, RigidBodyDynamicContactResponseSolver, } from "../collision/rigid-body-dynamic-contact-response-solver.js";
import { RigidBodyStaticContact, RigidBodyStaticContactResponseInput, RigidBodyStaticContactResponseSolver, } from "../collision/rigid-body-static-contact-response-solver.js";
import { PhysicsBasis, PhysicsBasisReorthogonalizationMode, PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehicleStaticCollisionContact, VehicleStaticCollisionContactBuffer, VehicleStaticCollisionQuery, VehicleStaticCollisionQueryResult, } from "./vehicle-static-collision-query.js";
export class RigidBodyStaticCollisionStepConfig {
    maximumContacts = 32;
    maximumCollisionRetries = 5;
    maximumShiftPasses = 2;
    penetrationDepthEpsilon = Math.fround(0.00001);
    standardShiftDepthScale = Math.fround(1.5);
    downwardShiftDepthScale = Math.fround(0.75);
    downwardShiftDotThreshold = Math.fround(-0.5);
    shiftAcceleration = Math.fround(7.2);
    externalContactPrecedenceInset = Math.fround(0.0001);
    basisReorthogonalizationMode = PhysicsBasisReorthogonalizationMode.preserveForward;
    validate() {
        if (!Number.isInteger(this.maximumContacts) || this.maximumContacts <= 0)
            throw new RangeError("maximumContacts is invalid.");
        if (!Number.isInteger(this.maximumCollisionRetries) || this.maximumCollisionRetries <= 0)
            throw new RangeError("maximumCollisionRetries is invalid.");
        if (!Number.isInteger(this.maximumShiftPasses) || this.maximumShiftPasses < 0)
            throw new RangeError("maximumShiftPasses is invalid.");
        PhysicsValidation.requireNonNegative(this.penetrationDepthEpsilon, "penetrationDepthEpsilon");
        PhysicsValidation.requireNonNegative(this.standardShiftDepthScale, "standardShiftDepthScale");
        PhysicsValidation.requireNonNegative(this.downwardShiftDepthScale, "downwardShiftDepthScale");
        PhysicsValidation.requireFinite(this.downwardShiftDotThreshold, "downwardShiftDotThreshold");
        PhysicsValidation.requireNonNegative(this.shiftAcceleration, "shiftAcceleration");
        PhysicsValidation.requireNonNegative(this.externalContactPrecedenceInset, "externalContactPrecedenceInset");
        if (!Number.isInteger(this.basisReorthogonalizationMode) ||
            this.basisReorthogonalizationMode < PhysicsBasisReorthogonalizationMode.preserveForward ||
            this.basisReorthogonalizationMode > PhysicsBasisReorthogonalizationMode.preserveUp) {
            throw new RangeError("basisReorthogonalizationMode is invalid.");
        }
    }
}
export class RigidBodyStaticCollisionStepInput {
    deltaSeconds;
    collisionEnabled;
    disableCollisionForce;
    disableTurnForce;
    disableMoveForce;
    infiniteMass;
    disableVerticalForce;
    submergedInFluid;
    treatAsPlayer;
    disableSpeedIntegration;
    doubleMass;
    vehicleBody;
    constructor(deltaSeconds, collisionEnabled, disableCollisionForce, disableTurnForce, disableMoveForce, infiniteMass, disableVerticalForce, submergedInFluid, treatAsPlayer, disableSpeedIntegration = false, doubleMass = false, vehicleBody = false) {
        this.deltaSeconds = deltaSeconds;
        this.collisionEnabled = collisionEnabled;
        this.disableCollisionForce = disableCollisionForce;
        this.disableTurnForce = disableTurnForce;
        this.disableMoveForce = disableMoveForce;
        this.infiniteMass = infiniteMass;
        this.disableVerticalForce = disableVerticalForce;
        this.submergedInFluid = submergedInFluid;
        this.treatAsPlayer = treatAsPlayer;
        this.disableSpeedIntegration = disableSpeedIntegration;
        this.doubleMass = doubleMass;
        this.vehicleBody = vehicleBody;
    }
}
export class RigidBodyStaticCollisionStepResult {
    collided;
    integratedFullStep;
    requiresExternalCollisionFallback;
    collisionChecks;
    observedContactCount;
    acceptedContactCount;
    appliedTravelFraction;
    maximumDamageImpulse;
    maximumDamageContact;
    shiftPassCount;
    shiftDistance;
    remainingPenetrationDepth;
    staticContactCount;
    dynamicContactCount;
    dynamicResponseCount;
    maximumDynamicImpulse;
    maximumCounterpartDamageImpulse;
    maximumDynamicDamageContact;
    lastDynamicContact;
    lastDynamicBodyId;
    lastDynamicBodyCategory;
    maximumDamageWasDynamic;
    constructor(collided, integratedFullStep, requiresExternalCollisionFallback, collisionChecks, observedContactCount, acceptedContactCount, appliedTravelFraction, maximumDamageImpulse, maximumDamageContact, shiftPassCount, shiftDistance, remainingPenetrationDepth, staticContactCount = 0, dynamicContactCount = 0, dynamicResponseCount = 0, maximumDynamicImpulse = 0, maximumCounterpartDamageImpulse = 0, maximumDynamicDamageContact = null, lastDynamicContact = null, lastDynamicBodyId = 0n, lastDynamicBodyCategory = 0, maximumDamageWasDynamic = false) {
        this.collided = collided;
        this.integratedFullStep = integratedFullStep;
        this.requiresExternalCollisionFallback = requiresExternalCollisionFallback;
        this.collisionChecks = collisionChecks;
        this.observedContactCount = observedContactCount;
        this.acceptedContactCount = acceptedContactCount;
        this.appliedTravelFraction = appliedTravelFraction;
        this.maximumDamageImpulse = maximumDamageImpulse;
        this.maximumDamageContact = maximumDamageContact;
        this.shiftPassCount = shiftPassCount;
        this.shiftDistance = shiftDistance;
        this.remainingPenetrationDepth = remainingPenetrationDepth;
        this.staticContactCount = staticContactCount;
        this.dynamicContactCount = dynamicContactCount;
        this.dynamicResponseCount = dynamicResponseCount;
        this.maximumDynamicImpulse = maximumDynamicImpulse;
        this.maximumCounterpartDamageImpulse = maximumCounterpartDamageImpulse;
        this.maximumDynamicDamageContact = maximumDynamicDamageContact;
        this.lastDynamicContact = lastDynamicContact;
        this.lastDynamicBodyId = lastDynamicBodyId;
        this.lastDynamicBodyCategory = lastDynamicBodyCategory;
        this.maximumDamageWasDynamic = maximumDamageWasDynamic;
    }
}
export class RigidBodyStaticCollisionStepper {
    maximumContacts;
    query;
    responseContacts;
    constructor(maximumContacts = 32) {
        this.maximumContacts = maximumContacts;
        if (!Number.isInteger(maximumContacts) || maximumContacts <= 0)
            throw new RangeError("maximumContacts is invalid.");
        this.query = new VehicleStaticCollisionQuery(maximumContacts);
        this.responseContacts = new Array(maximumContacts);
    }
    step(world, body, geometry, responseConfig, dynamicResponseConfig, stepConfig, input, adhesiveLimitProvider, dynamicCollisionProvider = null, queryObserver = null) {
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (geometry === null || geometry === undefined)
            throw new TypeError("geometry is required.");
        if (responseConfig === null || responseConfig === undefined)
            throw new TypeError("responseConfig is required.");
        if (dynamicResponseConfig === null || dynamicResponseConfig === undefined)
            throw new TypeError("dynamicResponseConfig is required.");
        if (stepConfig === null || stepConfig === undefined)
            throw new TypeError("stepConfig is required.");
        if (adhesiveLimitProvider === null || adhesiveLimitProvider === undefined) {
            throw new TypeError("adhesiveLimitProvider is required.");
        }
        if (!PhysicsValidation.isFinite(input.deltaSeconds) || input.deltaSeconds < 0) {
            throw new RangeError("input.deltaSeconds is invalid.");
        }
        geometry.validate();
        responseConfig.validate();
        dynamicResponseConfig.validate();
        stepConfig.validate();
        if (stepConfig.maximumContacts > this.maximumContacts) {
            throw new Error("The step contact capacity exceeds the stepper capacity.");
        }
        const originalTransform = body.state.transform;
        let collided = false;
        let collisionChecks = 0;
        let observedContacts = 0;
        let staticContactCount = 0;
        let dynamicContactCount = 0;
        let acceptedContacts = 0;
        let dynamicResponseCount = 0;
        let maximumStaticDamageImpulse = 0;
        let maximumDynamicDamageImpulse = 0;
        let maximumCounterpartDamageImpulse = 0;
        let maximumDynamicImpulse = 0;
        let maximumStaticDamageContact = null;
        let maximumDynamicDamageContact = null;
        let lastDynamicContact = null;
        let lastDynamicBodyId = 0n;
        let lastDynamicBodyCategory = 0;
        const primaryParticipant = new RigidBodyDynamicCollisionParticipant(body, input.disableCollisionForce, input.disableTurnForce, input.disableMoveForce, input.infiniteMass, input.doubleMass, input.disableVerticalForce, input.vehicleBody);
        for (let retry = 0; retry < stepConfig.maximumCollisionRetries; retry += 1) {
            body.state.transform = originalTransform;
            const displacement = PhysicsVector3.multiply(body.state.linearVelocity, input.deltaSeconds);
            const collisionQuery = this.queryNearest(world, body, geometry, displacement, dynamicCollisionProvider, stepConfig.externalContactPrecedenceInset, queryObserver);
            collisionChecks += 1;
            if (!collisionQuery.hasCollision) {
                this.applySpeed(body, input, stepConfig);
                return this.createResult(collided, collisionChecks, observedContacts, acceptedContacts, maximumStaticDamageImpulse, maximumDynamicDamageImpulse, maximumStaticDamageContact, maximumDynamicDamageContact, staticContactCount, dynamicContactCount, dynamicResponseCount, maximumDynamicImpulse, maximumCounterpartDamageImpulse, lastDynamicContact, lastDynamicBodyId, lastDynamicBodyCategory, 0, 0, 0);
            }
            collided = true;
            const responseContactCount = collisionQuery.contactCount;
            observedContacts += responseContactCount;
            const travelFraction = collisionQuery.travelFraction;
            body.state.transform = new PhysicsTransform(PhysicsVector3.add(originalTransform.position, PhysicsVector3.multiply(displacement, travelFraction)), originalTransform.basis);
            let accepted = 0;
            if (collisionQuery.isDynamic) {
                const dynamicContacts = collisionQuery.dynamicQuery.contacts;
                dynamicContactCount += responseContactCount;
                lastDynamicContact = dynamicContacts.getAt(responseContactCount - 1);
                const response = RigidBodyDynamicContactResponseSolver.resolve(primaryParticipant, dynamicResponseConfig, dynamicContacts);
                accepted = response.acceptedContactCount;
                dynamicResponseCount += accepted;
                maximumDynamicImpulse = Math.max(maximumDynamicImpulse, response.maximumAppliedImpulse);
                maximumCounterpartDamageImpulse = Math.max(maximumCounterpartDamageImpulse, response.maximumCounterpartDamageImpulse);
                if (response.maximumPrimaryDamageImpulse > maximumDynamicDamageImpulse) {
                    maximumDynamicDamageImpulse = response.maximumPrimaryDamageImpulse;
                    maximumDynamicDamageContact = response.maximumPrimaryDamageContactIndex >= 0
                        ? dynamicContacts.getAt(response.maximumPrimaryDamageContactIndex)
                        : null;
                }
                if (response.lastCounterpartBodyId !== 0n) {
                    lastDynamicBodyId = response.lastCounterpartBodyId;
                    lastDynamicBodyCategory = response.lastCounterpartCategory;
                }
            }
            else {
                const staticContacts = collisionQuery.staticQuery.contacts;
                staticContactCount += responseContactCount;
                const response = this.resolveStaticContacts(body, responseConfig, input, staticContacts, adhesiveLimitProvider);
                accepted = response.acceptedContactCount;
                if (response.maximumDamageImpulse > maximumStaticDamageImpulse) {
                    maximumStaticDamageImpulse = response.maximumDamageImpulse;
                    maximumStaticDamageContact = response.maximumDamageContactIndex >= 0
                        ? staticContacts.getAt(response.maximumDamageContactIndex)
                        : null;
                }
            }
            acceptedContacts += accepted;
            if (accepted !== 0)
                continue;
            body.state.transform = originalTransform;
            this.applySpeed(body, input, stepConfig);
            const shift = !collisionQuery.isDynamic &&
                hasPenetration(collisionQuery.staticQuery, stepConfig.penetrationDepthEpsilon)
                ? this.resolvePenetration(world, body, geometry, stepConfig, input.deltaSeconds, queryObserver)
                : { passCount: 0, shiftDistance: 0, remainingDepth: 0 };
            return this.createResult(collided, collisionChecks, observedContacts, acceptedContacts, maximumStaticDamageImpulse, maximumDynamicDamageImpulse, maximumStaticDamageContact, maximumDynamicDamageContact, staticContactCount, dynamicContactCount, dynamicResponseCount, maximumDynamicImpulse, maximumCounterpartDamageImpulse, lastDynamicContact, lastDynamicBodyId, lastDynamicBodyCategory, shift.passCount, shift.shiftDistance, shift.remainingDepth);
        }
        body.state.transform = originalTransform;
        const finalDisplacement = PhysicsVector3.multiply(body.state.linearVelocity, input.deltaSeconds);
        const finalQuery = this.queryNearest(world, body, geometry, finalDisplacement, dynamicCollisionProvider, stepConfig.externalContactPrecedenceInset, queryObserver);
        collisionChecks += 1;
        body.state.transform = originalTransform;
        this.applySpeed(body, input, stepConfig);
        if (finalQuery.hasCollision) {
            observedContacts += finalQuery.contactCount;
            if (finalQuery.isDynamic) {
                const dynamicContacts = finalQuery.dynamicQuery.contacts;
                dynamicContactCount += finalQuery.contactCount;
                lastDynamicContact = dynamicContacts.getAt(finalQuery.contactCount - 1);
                const response = RigidBodyDynamicContactResponseSolver.resolve(primaryParticipant, dynamicResponseConfig, dynamicContacts);
                acceptedContacts += response.acceptedContactCount;
                dynamicResponseCount += response.acceptedContactCount;
                maximumDynamicImpulse = Math.max(maximumDynamicImpulse, response.maximumAppliedImpulse);
                maximumCounterpartDamageImpulse = Math.max(maximumCounterpartDamageImpulse, response.maximumCounterpartDamageImpulse);
                if (response.maximumPrimaryDamageImpulse > maximumDynamicDamageImpulse) {
                    maximumDynamicDamageImpulse = response.maximumPrimaryDamageImpulse;
                    maximumDynamicDamageContact = response.maximumPrimaryDamageContactIndex >= 0
                        ? dynamicContacts.getAt(response.maximumPrimaryDamageContactIndex)
                        : null;
                }
                if (response.lastCounterpartBodyId !== 0n) {
                    lastDynamicBodyId = response.lastCounterpartBodyId;
                    lastDynamicBodyCategory = response.lastCounterpartCategory;
                }
            }
            else {
                const staticContacts = finalQuery.staticQuery.contacts;
                staticContactCount += finalQuery.contactCount;
                const response = this.resolveStaticContacts(body, responseConfig, input, staticContacts, adhesiveLimitProvider);
                acceptedContacts += response.acceptedContactCount;
                if (response.maximumDamageImpulse > maximumStaticDamageImpulse) {
                    maximumStaticDamageImpulse = response.maximumDamageImpulse;
                    maximumStaticDamageContact = response.maximumDamageContactIndex >= 0
                        ? staticContacts.getAt(response.maximumDamageContactIndex)
                        : null;
                }
            }
        }
        let finalShift = { passCount: 0, shiftDistance: 0, remainingDepth: 0 };
        if (finalQuery.hasCollision && !finalQuery.isDynamic) {
            const overlap = this.query.query(world, body, geometry, PhysicsVector3.zero, queryObserver);
            if (hasPenetration(overlap, stepConfig.penetrationDepthEpsilon)) {
                finalShift = this.resolvePenetration(world, body, geometry, stepConfig, input.deltaSeconds, queryObserver);
            }
        }
        return this.createResult(true, collisionChecks, observedContacts, acceptedContacts, maximumStaticDamageImpulse, maximumDynamicDamageImpulse, maximumStaticDamageContact, maximumDynamicDamageContact, staticContactCount, dynamicContactCount, dynamicResponseCount, maximumDynamicImpulse, maximumCounterpartDamageImpulse, lastDynamicContact, lastDynamicBodyId, lastDynamicBodyCategory, finalShift.passCount, finalShift.shiftDistance, finalShift.remainingDepth);
    }
    resolveStaticContacts(body, responseConfig, input, contacts, provider) {
        if (contacts.count > this.responseContacts.length) {
            throw new Error("Static contact capacity exceeded.");
        }
        for (let index = 0; index < contacts.count; index += 1) {
            const contact = contacts.getAt(index);
            const adhesiveLimit = provider.getAdhesiveLimit(contact);
            if (!PhysicsValidation.isFinite(adhesiveLimit) || adhesiveLimit < 0) {
                throw new Error("Adhesive limit must be finite and non-negative.");
            }
            this.responseContacts[index] = new RigidBodyStaticContact(contact.point, contact.normal, adhesiveLimit);
        }
        return RigidBodyStaticContactResponseSolver.resolve(body, responseConfig, new RigidBodyStaticContactResponseInput(input.deltaSeconds, input.collisionEnabled, input.disableCollisionForce, input.disableTurnForce, input.disableMoveForce, input.infiniteMass, input.disableVerticalForce, input.submergedInFluid, input.treatAsPlayer), this.responseContacts, contacts.count);
    }
    resolvePenetration(world, body, geometry, config, deltaSeconds, observer) {
        let passCount = 0;
        let shiftDistance = 0;
        for (let pass = 0; pass < config.maximumShiftPasses; pass += 1) {
            const overlap = this.query.query(world, body, geometry, PhysicsVector3.zero, observer);
            let shift = PhysicsVector3.zero;
            let maximumDepth = 0;
            let accepted = 0;
            for (let index = 0; index < overlap.contacts.count; index += 1) {
                const contact = overlap.contacts.getAt(index);
                if (!Number.isFinite(contact.depth) || contact.depth <= config.penetrationDepthEpsilon ||
                    !contact.normal.isFinite || contact.normal.lengthSquared() <= 0.0000000001)
                    continue;
                shift = PhysicsVector3.add(shift, PhysicsVector3.normalize(contact.normal));
                maximumDepth = Math.max(maximumDepth, contact.depth);
                accepted += 1;
            }
            if (accepted === 0 || shift.lengthSquared() <= 0.0000000001)
                break;
            if (shift.length() > 1)
                shift = PhysicsVector3.normalize(shift);
            const depthScale = shift.y >= config.downwardShiftDotThreshold
                ? config.standardShiftDepthScale
                : config.downwardShiftDepthScale;
            const positionDelta = PhysicsVector3.multiply(shift, maximumDepth * depthScale);
            body.state.transform = new PhysicsTransform(PhysicsVector3.add(body.state.transform.position, positionDelta), body.state.transform.basis);
            const speedShift = shift.y < 0 ? new PhysicsVector3(shift.x, 0, shift.z) : shift;
            body.state.linearVelocity = PhysicsVector3.add(body.state.linearVelocity, PhysicsVector3.multiply(speedShift, config.shiftAcceleration * deltaSeconds));
            passCount += 1;
            shiftDistance += positionDelta.length();
        }
        const remaining = this.query.query(world, body, geometry, PhysicsVector3.zero, observer);
        let remainingDepth = 0;
        for (let index = 0; index < remaining.contacts.count; index += 1) {
            remainingDepth = Math.max(remainingDepth, remaining.contacts.getAt(index).depth);
        }
        return { passCount, shiftDistance, remainingDepth };
    }
    queryNearest(world, body, geometry, displacement, dynamicProvider, precedenceInset, observer) {
        const staticQuery = this.query.query(world, body, geometry, displacement, observer);
        if (dynamicProvider === null)
            return CollisionQuerySelection.fromStatic(staticQuery);
        const dynamicQuery = dynamicProvider.query(body, displacement);
        if (!dynamicQuery.hasCollision)
            return CollisionQuerySelection.fromStatic(staticQuery);
        if (!staticQuery.hasCollision)
            return CollisionQuerySelection.fromDynamic(dynamicQuery);
        return dynamicQuery.travelDistance + precedenceInset < staticQuery.travelDistance
            ? CollisionQuerySelection.fromDynamic(dynamicQuery)
            : CollisionQuerySelection.fromStatic(staticQuery);
    }
    applySpeed(body, input, config) {
        const transform = body.state.transform;
        let position = transform.position;
        let basis = transform.basis;
        if (input.disableSpeedIntegration || input.disableMoveForce) {
            body.state.linearVelocity = PhysicsVector3.zero;
        }
        else {
            position = PhysicsVector3.add(position, PhysicsVector3.multiply(body.state.linearVelocity, input.deltaSeconds));
        }
        if (input.disableSpeedIntegration) {
            body.state.angularVelocity = PhysicsVector3.zero;
        }
        else {
            const angularStep = PhysicsVector3.multiply(body.state.angularVelocity, input.deltaSeconds);
            basis = new PhysicsBasis(PhysicsVector3.add(basis.right, PhysicsVector3.cross(angularStep, basis.right)), PhysicsVector3.add(basis.forward, PhysicsVector3.cross(angularStep, basis.forward)), PhysicsVector3.add(basis.up, PhysicsVector3.cross(angularStep, basis.up)));
            if (!input.infiniteMass && !input.disableMoveForce) {
                const negativeCenter = basis.transformDirection(PhysicsVector3.negate(body.config.centerOfMass));
                position = PhysicsVector3.add(position, PhysicsVector3.cross(angularStep, negativeCenter));
            }
        }
        body.state.transform = new PhysicsTransform(position, basis.reorthogonalize(config.basisReorthogonalizationMode));
        body.state.validate();
    }
    createResult(collided, collisionChecks, observedContacts, acceptedContacts, maximumStaticDamageImpulse, maximumDynamicDamageImpulse, maximumStaticDamageContact, maximumDynamicDamageContact, staticContactCount, dynamicContactCount, dynamicResponseCount, maximumDynamicImpulse, maximumCounterpartDamageImpulse, lastDynamicContact, lastDynamicBodyId, lastDynamicBodyCategory, shiftPassCount, shiftDistance, remainingDepth) {
        const dynamicMaximum = maximumDynamicDamageImpulse > maximumStaticDamageImpulse;
        return new RigidBodyStaticCollisionStepResult(collided, true, false, collisionChecks, observedContacts, acceptedContacts, 1, Math.max(maximumStaticDamageImpulse, maximumDynamicDamageImpulse), dynamicMaximum ? null : maximumStaticDamageContact, shiftPassCount, shiftDistance, remainingDepth, staticContactCount, dynamicContactCount, dynamicResponseCount, maximumDynamicImpulse, maximumCounterpartDamageImpulse, maximumDynamicDamageContact, lastDynamicContact, lastDynamicBodyId, lastDynamicBodyCategory, dynamicMaximum);
    }
}
class CollisionQuerySelection {
    staticValue;
    dynamicValue;
    isDynamic;
    constructor(staticValue, dynamicValue, isDynamic) {
        this.staticValue = staticValue;
        this.dynamicValue = dynamicValue;
        this.isDynamic = isDynamic;
    }
    get staticQuery() {
        if (this.staticValue === null)
            throw new Error("The collision selection is dynamic.");
        return this.staticValue;
    }
    get dynamicQuery() {
        if (this.dynamicValue === null)
            throw new Error("The collision selection is static.");
        return this.dynamicValue;
    }
    get hasCollision() {
        return this.isDynamic ? this.dynamicQuery.hasCollision : this.staticQuery.hasCollision;
    }
    get contactCount() {
        return this.isDynamic
            ? this.dynamicQuery.contacts.count
            : this.staticQuery.contacts.count;
    }
    get travelFraction() {
        return this.isDynamic
            ? this.dynamicQuery.travelFraction
            : this.staticQuery.travelFraction;
    }
    static fromStatic(queryResult) {
        return new CollisionQuerySelection(queryResult, null, false);
    }
    static fromDynamic(queryResult) {
        return new CollisionQuerySelection(null, queryResult, true);
    }
}
function hasPenetration(collisionQuery, epsilon) {
    return findMaximumPenetrationDepth(collisionQuery) > epsilon;
}
function findMaximumPenetrationDepth(collisionQuery) {
    let maximumDepth = 0;
    for (let index = 0; index < collisionQuery.contacts.count; index += 1) {
        const depth = collisionQuery.contacts.getAt(index).depth;
        if (PhysicsValidation.isFinite(depth))
            maximumDepth = Math.max(maximumDepth, depth);
    }
    return maximumDepth;
}
