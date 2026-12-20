import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsSurfaceCategory } from "../surfaces/physics-surface-config.js";
import { VehicleAuxiliaryWheelContact } from "./vehicle-auxiliary-config.js";
import { VehiclePhysicsFeatures } from "./vehicle-physics-config.js";
export var VehicleSurfaceResistanceResultKind;
(function (VehicleSurfaceResistanceResultKind) {
    VehicleSurfaceResistanceResultKind[VehicleSurfaceResistanceResultKind["noWheelContact"] = 0] = "noWheelContact";
    VehicleSurfaceResistanceResultKind[VehicleSurfaceResistanceResultKind["nonSoftSurface"] = 1] = "nonSoftSurface";
    VehicleSurfaceResistanceResultKind[VehicleSurfaceResistanceResultKind["exemptVehicle"] = 2] = "exemptVehicle";
    VehicleSurfaceResistanceResultKind[VehicleSurfaceResistanceResultKind["resistanceApplied"] = 3] = "resistanceApplied";
})(VehicleSurfaceResistanceResultKind || (VehicleSurfaceResistanceResultKind = {}));
export class VehicleSurfaceResistanceFrame {
    result;
    currentContactWheelCount;
    softContactWheelCount;
    representativeSurfaceId;
    representativeCategory;
    boggedDown;
    wetness;
    resistanceCoefficient;
    horizontalSpeedBefore;
    horizontalSpeedAfter;
    appliedImpulse;
    constructor(result, currentContactWheelCount, softContactWheelCount, representativeSurfaceId, representativeCategory, boggedDown, wetness, resistanceCoefficient, horizontalSpeedBefore, horizontalSpeedAfter, appliedImpulse) {
        this.result = result;
        this.currentContactWheelCount = currentContactWheelCount;
        this.softContactWheelCount = softContactWheelCount;
        this.representativeSurfaceId = representativeSurfaceId;
        this.representativeCategory = representativeCategory;
        this.boggedDown = boggedDown;
        this.wetness = wetness;
        this.resistanceCoefficient = resistanceCoefficient;
        this.horizontalSpeedBefore = horizontalSpeedBefore;
        this.horizontalSpeedAfter = horizontalSpeedAfter;
        this.appliedImpulse = appliedImpulse;
    }
    get resistanceActive() { return this.result === VehicleSurfaceResistanceResultKind.resistanceApplied; }
}
export class VehicleSurfaceResistanceSolver {
    static epsilon = 0.000001;
    constructor() { }
    static process(vehicle, contacts, wetness, exemptVehicle, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        VehicleSurfaceResistanceSolver.validateContacts(vehicle, contacts);
        PhysicsValidation.requireUnit(wetness, "wetness");
        PhysicsValidation.requireNonNegative(deltaSeconds, "deltaSeconds");
        const config = vehicle.physics.surfaceResistance;
        config.validate();
        const body = vehicle.state.body;
        const up = PhysicsVector3.normalize(body.transform.basis.transformDirection(vehicle.geometry.localUpAxis));
        const velocityPerReferenceStep = PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond);
        const horizontalVelocity = PhysicsVector3.subtract(velocityPerReferenceStep, PhysicsVector3.multiply(up, PhysicsVector3.dot(velocityPerReferenceStep, up)));
        const speedBefore = horizontalVelocity.length();
        let currentContactCount = 0;
        let softContactCount = 0;
        let representativeSurfaceId = 0;
        let representativeCategory = PhysicsSurfaceCategory.road;
        let representativeAssigned = false;
        for (let index = 0; index < contacts.length; index += 1) {
            const wheel = contacts[index];
            if (!wheel.hasContact || wheel.compression >= 1)
                continue;
            currentContactCount += 1;
            if (!representativeAssigned) {
                representativeSurfaceId = wheel.surfaceId;
                representativeCategory = wheel.surfaceCategory;
                representativeAssigned = true;
            }
            if (wheel.surfaceCategory !== PhysicsSurfaceCategory.sand)
                continue;
            softContactCount += 1;
            representativeSurfaceId = wheel.surfaceId;
            representativeCategory = wheel.surfaceCategory;
        }
        if (currentContactCount === 0)
            return VehicleSurfaceResistanceSolver.passive(VehicleSurfaceResistanceResultKind.noWheelContact, currentContactCount, softContactCount, representativeSurfaceId, representativeCategory, wetness, speedBefore, config.referenceStepsPerSecond);
        if (softContactCount === 0)
            return VehicleSurfaceResistanceSolver.passive(VehicleSurfaceResistanceResultKind.nonSoftSurface, currentContactCount, softContactCount, representativeSurfaceId, representativeCategory, wetness, speedBefore, config.referenceStepsPerSecond);
        if (exemptVehicle)
            return VehicleSurfaceResistanceSolver.passive(VehicleSurfaceResistanceResultKind.exemptVehicle, currentContactCount, softContactCount, representativeSurfaceId, representativeCategory, wetness, speedBefore, config.referenceStepsPerSecond);
        const boggedDown = horizontalVelocity.lengthSquared() <= config.boggedSpeedPerReferenceStep ** 2;
        let resistanceVector = horizontalVelocity;
        let resistance = config.baseResistance;
        if (!boggedDown) {
            const magnitude = horizontalVelocity.length();
            resistanceVector = magnitude > VehicleSurfaceResistanceSolver.epsilon
                ? PhysicsVector3.multiply(PhysicsVector3.divide(horizontalVelocity, magnitude), config.highSpeedResistanceLengthPerReferenceStep)
                : PhysicsVector3.zero;
            resistance *= Math.max(config.minimumHighSpeedScale, 1 - magnitude - magnitude);
        }
        if (VehicleSurfaceResistanceSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.enhancedOffroadCapability))
            resistance *= config.enhancedOffroadCapabilityScale;
        else if (VehicleSurfaceResistanceSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.offroadCapability))
            resistance *= config.offroadCapabilityScale;
        if (wetness > config.wetSurfaceThreshold)
            resistance *= config.wetSandScaleBase - wetness;
        const referenceTimeStep = deltaSeconds * config.referenceStepsPerSecond;
        const sourceImpulse = PhysicsVector3.multiply(resistanceVector, -(resistance * referenceTimeStep * vehicle.physics.body.mass));
        const impulse = PhysicsVector3.multiply(sourceImpulse, config.referenceStepsPerSecond);
        vehicle.body.applyImpulse(impulse);
        const velocityAfter = PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond);
        const horizontalAfter = PhysicsVector3.subtract(velocityAfter, PhysicsVector3.multiply(up, PhysicsVector3.dot(velocityAfter, up)));
        return new VehicleSurfaceResistanceFrame(VehicleSurfaceResistanceResultKind.resistanceApplied, currentContactCount, softContactCount, representativeSurfaceId, representativeCategory, boggedDown, wetness, resistance, speedBefore * config.referenceStepsPerSecond, horizontalAfter.length() * config.referenceStepsPerSecond, impulse);
    }
    static passive(result, current, soft, id, category, wetness, speedPerStep, rate) {
        const speed = speedPerStep * rate;
        return new VehicleSurfaceResistanceFrame(result, current, soft, id, category, false, wetness, 0, speed, speed, PhysicsVector3.zero);
    }
    static hasFeature(features, feature) { return (features & feature) === feature; }
    static validateContacts(vehicle, contacts) {
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (contacts.length !== vehicle.state.wheels.length)
            throw new RangeError("Wheel contact counts do not match.");
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            if (contact === undefined)
                throw new TypeError("Contact entry cannot be null.");
            contact.validate(index);
        }
    }
}
