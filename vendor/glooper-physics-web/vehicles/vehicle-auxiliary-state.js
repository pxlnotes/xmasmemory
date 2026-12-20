import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehicleCollisionComponent, VehicleDamageComponent, VehicleDamageResultKind, } from "./vehicle-damage-solver.js";
export class VehicleAuxiliaryState {
    airborne = new VehicleAirborneState();
    highSpeedSuspension;
    recovery = new VehicleRecoveryState();
    damage = new VehicleDamageState();
    constructor(wheelCount) {
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        this.highSpeedSuspension = new VehicleHighSpeedSuspensionState(wheelCount);
    }
    reset(config) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        this.airborne.reset();
        this.highSpeedSuspension.reset();
        this.recovery.reset();
        this.damage.reset(config.damage);
    }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        this.airborne.copyFrom(source.airborne);
        this.highSpeedSuspension.copyFrom(source.highSpeedSuspension);
        this.recovery.copyFrom(source.recovery);
        this.damage.copyFrom(source.damage);
    }
    validate(wheelCount) {
        this.airborne.validate(wheelCount);
        this.highSpeedSuspension.validate(wheelCount);
        this.recovery.validate();
        this.damage.validate();
    }
}
export class VehicleAirborneState {
    /** @internal */ initialized = false;
    get isInitialized() { return this.initialized; }
    /** @internal */ previousIsAirborne = false;
    /** @internal */ previousCurrentWheelContacts = 0;
    current = null;
    reset() {
        this.initialized = false;
        this.previousIsAirborne = false;
        this.previousCurrentWheelContacts = 0;
        this.current = null;
    }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        this.initialized = source.initialized;
        this.previousIsAirborne = source.previousIsAirborne;
        this.previousCurrentWheelContacts = source.previousCurrentWheelContacts;
        this.current = source.current;
    }
    /** @internal */ validate(wheelCount) {
        if (this.previousCurrentWheelContacts < 0 || this.previousCurrentWheelContacts > wheelCount) {
            throw new RangeError("previousCurrentWheelContacts is invalid.");
        }
        if (this.current !== null)
            this.current.validate(wheelCount);
    }
}
export class VehicleHighSpeedSuspensionState {
    previousCompression;
    constructor(wheelCount) {
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        this.previousCompression = new Float32Array(wheelCount);
        this.reset();
    }
    get wheelCount() { return this.previousCompression.length; }
    getPreviousCompression(wheelIndex) {
        if (!Number.isInteger(wheelIndex) || wheelIndex < 0 || wheelIndex >= this.previousCompression.length) {
            throw new RangeError("wheelIndex is invalid.");
        }
        return this.previousCompression[wheelIndex];
    }
    capture(contacts) {
        this.validateContacts(contacts);
        for (let index = 0; index < this.previousCompression.length; index += 1) {
            this.previousCompression[index] = contacts[index]?.compression;
        }
    }
    reset() { this.previousCompression.fill(1); }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        if (source.previousCompression.length !== this.previousCompression.length) {
            throw new RangeError("High-speed suspension wheel counts do not match.");
        }
        this.previousCompression.set(source.previousCompression);
    }
    /** @internal */ validate(wheelCount) {
        if (wheelCount !== this.previousCompression.length)
            throw new RangeError("wheelCount is invalid.");
        for (let index = 0; index < this.previousCompression.length; index += 1) {
            PhysicsValidation.requireFinite(this.previousCompression[index], "previousCompression");
        }
    }
    validateContacts(contacts) {
        if (contacts === null || contacts === undefined)
            throw new TypeError("contacts is required.");
        if (contacts.length !== this.previousCompression.length)
            throw new RangeError("Wheel contact counts do not match.");
        for (let index = 0; index < contacts.length; index += 1) {
            const contact = contacts[index];
            if (contact === undefined || contact === null)
                throw new TypeError("Wheel contact entries cannot be null.");
            contact.validate(index);
        }
    }
}
export class VehicleRecoveryState {
    restCounter = 0;
    smoothedLinearVelocityPerReferenceStep = PhysicsVector3.zero;
    smoothedAngularVelocityPerReferenceStep = PhysicsVector3.zero;
    reset() {
        this.restCounter = 0;
        this.smoothedLinearVelocityPerReferenceStep = PhysicsVector3.zero;
        this.smoothedAngularVelocityPerReferenceStep = PhysicsVector3.zero;
    }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        this.restCounter = source.restCounter;
        this.smoothedLinearVelocityPerReferenceStep = source.smoothedLinearVelocityPerReferenceStep;
        this.smoothedAngularVelocityPerReferenceStep = source.smoothedAngularVelocityPerReferenceStep;
    }
    /** @internal */ validate() {
        if (!Number.isInteger(this.restCounter) || this.restCounter < 0)
            throw new RangeError("restCounter is invalid.");
        if (!this.smoothedLinearVelocityPerReferenceStep.isFinite)
            throw new RangeError("smoothedLinearVelocityPerReferenceStep is invalid.");
        if (!this.smoothedAngularVelocityPerReferenceStep.isFinite)
            throw new RangeError("smoothedAngularVelocityPerReferenceStep is invalid.");
    }
}
export var VehiclePartDamageState;
(function (VehiclePartDamageState) {
    VehiclePartDamageState[VehiclePartDamageState["intact"] = 0] = "intact";
    VehiclePartDamageState[VehiclePartDamageState["opened"] = 1] = "opened";
    VehiclePartDamageState[VehiclePartDamageState["damaged"] = 2] = "damaged";
    VehiclePartDamageState[VehiclePartDamageState["openedDamaged"] = 3] = "openedDamaged";
    VehiclePartDamageState[VehiclePartDamageState["missing"] = 4] = "missing";
})(VehiclePartDamageState || (VehiclePartDamageState = {}));
export class VehicleDamageState {
    static initialRandomSeed = 1;
    panels = new Uint8Array(7);
    doors = new Uint8Array(6);
    smashedLights = new Array(4).fill(false);
    randomSeed = VehicleDamageState.initialRandomSeed;
    health = 0;
    engineStatus = 0;
    impactSequence = 0;
    lastResult = VehicleDamageResultKind.none;
    lastImpactIntensity = 0;
    lastMinimumIntensity = 0;
    lastHealthLoss = 0;
    lastCollisionComponent = VehicleCollisionComponent.default;
    lastDamageComponent = VehicleDamageComponent.none;
    lastComponentState = 0;
    getPanel(index) { return this.panels[index]; }
    getDoor(index) { return this.doors[index]; }
    isLightSmashed(index) { return this.smashedLights[index]; }
    /** @internal */ setPanel(index, value) { this.panels[index] = value; }
    /** @internal */ setDoor(index, value) { this.doors[index] = value; }
    /** @internal */ smashLight(index) {
        if (index >= 0 && index < this.smashedLights.length)
            this.smashedLights[index] = true;
    }
    /** @internal */ nextDeterministicRandom(minimum, maximum) {
        if (minimum === undefined || maximum === undefined) {
            this.randomSeed = (Math.imul(this.randomSeed, 214013) + 2531011) >>> 0;
            return (this.randomSeed >>> 16) & 0x7fff;
        }
        if (Number.isInteger(minimum) && Number.isInteger(maximum)) {
            if (maximum <= minimum)
                return minimum;
            const amount = this.nextDeterministicRandom() / 32767;
            const inclusiveMaximum = maximum - 1;
            return Math.trunc(minimum + (inclusiveMaximum - minimum) * amount);
        }
        const amount = this.nextDeterministicRandom() / 32767;
        return minimum + (maximum - minimum) * amount;
    }
    reset(config) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        this.health = config.fullHealth;
        this.engineStatus = 0;
        this.impactSequence = 0;
        this.lastResult = VehicleDamageResultKind.none;
        this.lastImpactIntensity = 0;
        this.lastMinimumIntensity = 0;
        this.lastHealthLoss = 0;
        this.lastCollisionComponent = VehicleCollisionComponent.default;
        this.lastDamageComponent = VehicleDamageComponent.none;
        this.lastComponentState = 0;
        this.panels.fill(VehiclePartDamageState.intact);
        this.doors.fill(VehiclePartDamageState.intact);
        this.smashedLights.fill(false);
        this.randomSeed = VehicleDamageState.initialRandomSeed;
    }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        this.health = source.health;
        this.engineStatus = source.engineStatus;
        this.impactSequence = source.impactSequence;
        this.lastResult = source.lastResult;
        this.lastImpactIntensity = source.lastImpactIntensity;
        this.lastMinimumIntensity = source.lastMinimumIntensity;
        this.lastHealthLoss = source.lastHealthLoss;
        this.lastCollisionComponent = source.lastCollisionComponent;
        this.lastDamageComponent = source.lastDamageComponent;
        this.lastComponentState = source.lastComponentState;
        this.panels.set(source.panels);
        this.doors.set(source.doors);
        for (let index = 0; index < this.smashedLights.length; index += 1)
            this.smashedLights[index] = source.smashedLights[index];
        this.randomSeed = source.randomSeed;
    }
    /** @internal */ validate() {
        PhysicsValidation.requireNonNegative(this.health, "health");
        if (!Number.isInteger(this.impactSequence) || this.impactSequence < 0)
            throw new RangeError("impactSequence is invalid.");
        PhysicsValidation.requireNonNegative(this.lastImpactIntensity, "lastImpactIntensity");
        PhysicsValidation.requireNonNegative(this.lastMinimumIntensity, "lastMinimumIntensity");
        PhysicsValidation.requireFinite(this.lastHealthLoss, "lastHealthLoss");
        if (!Number.isInteger(this.lastResult) || this.lastResult < 0 || this.lastResult > 3)
            throw new RangeError("lastResult is invalid.");
        if (!Number.isInteger(this.lastCollisionComponent) || this.lastCollisionComponent < 0 || this.lastCollisionComponent > 19)
            throw new RangeError("lastCollisionComponent is invalid.");
        if (!Number.isInteger(this.lastDamageComponent) || this.lastDamageComponent < 0 || this.lastDamageComponent > 17)
            throw new RangeError("lastDamageComponent is invalid.");
    }
}
