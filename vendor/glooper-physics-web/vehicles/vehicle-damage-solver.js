import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehicleAuxiliaryWheelContact } from "./vehicle-auxiliary-config.js";
import { VehicleDamageState, VehiclePartDamageState } from "./vehicle-auxiliary-state.js";
import { VehicleTyreState } from "./vehicle-physics-state.js";
export var VehicleCollisionComponent;
(function (VehicleCollisionComponent) {
    VehicleCollisionComponent[VehicleCollisionComponent["default"] = 0] = "default";
    VehicleCollisionComponent[VehicleCollisionComponent["bonnet"] = 1] = "bonnet";
    VehicleCollisionComponent[VehicleCollisionComponent["boot"] = 2] = "boot";
    VehicleCollisionComponent[VehicleCollisionComponent["frontBumper"] = 3] = "frontBumper";
    VehicleCollisionComponent[VehicleCollisionComponent["rearBumper"] = 4] = "rearBumper";
    VehicleCollisionComponent[VehicleCollisionComponent["frontLeftDoor"] = 5] = "frontLeftDoor";
    VehicleCollisionComponent[VehicleCollisionComponent["frontRightDoor"] = 6] = "frontRightDoor";
    VehicleCollisionComponent[VehicleCollisionComponent["rearLeftDoor"] = 7] = "rearLeftDoor";
    VehicleCollisionComponent[VehicleCollisionComponent["rearRightDoor"] = 8] = "rearRightDoor";
    VehicleCollisionComponent[VehicleCollisionComponent["frontLeftWing"] = 9] = "frontLeftWing";
    VehicleCollisionComponent[VehicleCollisionComponent["frontRightWing"] = 10] = "frontRightWing";
    VehicleCollisionComponent[VehicleCollisionComponent["rearLeftWing"] = 11] = "rearLeftWing";
    VehicleCollisionComponent[VehicleCollisionComponent["rearRightWing"] = 12] = "rearRightWing";
    VehicleCollisionComponent[VehicleCollisionComponent["frontLeftWheel"] = 13] = "frontLeftWheel";
    VehicleCollisionComponent[VehicleCollisionComponent["frontRightWheel"] = 14] = "frontRightWheel";
    VehicleCollisionComponent[VehicleCollisionComponent["rearLeftWheel"] = 15] = "rearLeftWheel";
    VehicleCollisionComponent[VehicleCollisionComponent["rearRightWheel"] = 16] = "rearRightWheel";
    VehicleCollisionComponent[VehicleCollisionComponent["windscreen"] = 19] = "windscreen";
})(VehicleCollisionComponent || (VehicleCollisionComponent = {}));
export var VehicleDamageComponent;
(function (VehicleDamageComponent) {
    VehicleDamageComponent[VehicleDamageComponent["none"] = 0] = "none";
    VehicleDamageComponent[VehicleDamageComponent["frontLeftWheel"] = 1] = "frontLeftWheel";
    VehicleDamageComponent[VehicleDamageComponent["frontRightWheel"] = 2] = "frontRightWheel";
    VehicleDamageComponent[VehicleDamageComponent["rearLeftWheel"] = 3] = "rearLeftWheel";
    VehicleDamageComponent[VehicleDamageComponent["rearRightWheel"] = 4] = "rearRightWheel";
    VehicleDamageComponent[VehicleDamageComponent["bonnet"] = 5] = "bonnet";
    VehicleDamageComponent[VehicleDamageComponent["boot"] = 6] = "boot";
    VehicleDamageComponent[VehicleDamageComponent["frontLeftDoor"] = 7] = "frontLeftDoor";
    VehicleDamageComponent[VehicleDamageComponent["frontRightDoor"] = 8] = "frontRightDoor";
    VehicleDamageComponent[VehicleDamageComponent["rearLeftDoor"] = 9] = "rearLeftDoor";
    VehicleDamageComponent[VehicleDamageComponent["rearRightDoor"] = 10] = "rearRightDoor";
    VehicleDamageComponent[VehicleDamageComponent["frontLeftWing"] = 11] = "frontLeftWing";
    VehicleDamageComponent[VehicleDamageComponent["frontRightWing"] = 12] = "frontRightWing";
    VehicleDamageComponent[VehicleDamageComponent["rearLeftWing"] = 13] = "rearLeftWing";
    VehicleDamageComponent[VehicleDamageComponent["rearRightWing"] = 14] = "rearRightWing";
    VehicleDamageComponent[VehicleDamageComponent["windscreen"] = 15] = "windscreen";
    VehicleDamageComponent[VehicleDamageComponent["frontBumper"] = 16] = "frontBumper";
    VehicleDamageComponent[VehicleDamageComponent["rearBumper"] = 17] = "rearBumper";
})(VehicleDamageComponent || (VehicleDamageComponent = {}));
export var VehicleDamageResultKind;
(function (VehicleDamageResultKind) {
    VehicleDamageResultKind[VehicleDamageResultKind["none"] = 0] = "none";
    VehicleDamageResultKind[VehicleDamageResultKind["groundContactRejected"] = 1] = "groundContactRejected";
    VehicleDamageResultKind[VehicleDamageResultKind["belowIntensityThreshold"] = 2] = "belowIntensityThreshold";
    VehicleDamageResultKind[VehicleDamageResultKind["applied"] = 3] = "applied";
})(VehicleDamageResultKind || (VehicleDamageResultKind = {}));
export class VehicleDamageContact {
    point;
    normal;
    counterpartIsDynamic;
    component;
    constructor(point, normal, counterpartIsDynamic, component) {
        this.point = point;
        this.normal = normal;
        this.counterpartIsDynamic = counterpartIsDynamic;
        this.component = component;
    }
    validate() {
        if (!this.point.isFinite)
            throw new RangeError("point is invalid.");
        if (!this.normal.isFinite)
            throw new RangeError("normal is invalid.");
        if (!Number.isInteger(this.component) || this.component < 0 || this.component > 19)
            throw new RangeError("component is invalid.");
    }
}
export class VehicleDamageFrame {
    health;
    engineStatus;
    impactSequence;
    lastResult;
    lastImpactIntensity;
    lastMinimumIntensity;
    lastHealthLoss;
    lastCollisionComponent;
    lastDamageComponent;
    lastComponentState;
    frontLeftTyre;
    rearLeftTyre;
    frontRightTyre;
    rearRightTyre;
    constructor(health, engineStatus, impactSequence, lastResult, lastImpactIntensity, lastMinimumIntensity, lastHealthLoss, lastCollisionComponent, lastDamageComponent, lastComponentState, frontLeftTyre, rearLeftTyre, frontRightTyre, rearRightTyre) {
        this.health = health;
        this.engineStatus = engineStatus;
        this.impactSequence = impactSequence;
        this.lastResult = lastResult;
        this.lastImpactIntensity = lastImpactIntensity;
        this.lastMinimumIntensity = lastMinimumIntensity;
        this.lastHealthLoss = lastHealthLoss;
        this.lastCollisionComponent = lastCollisionComponent;
        this.lastDamageComponent = lastDamageComponent;
        this.lastComponentState = lastComponentState;
        this.frontLeftTyre = frontLeftTyre;
        this.rearLeftTyre = rearLeftTyre;
        this.frontRightTyre = frontRightTyre;
        this.rearRightTyre = rearRightTyre;
    }
}
class ComponentGroup {
    group;
    relativeIndex;
    constructor(group, relativeIndex) {
        this.group = group;
        this.relativeIndex = relativeIndex;
    }
}
export class VehicleDamageSolver {
    static componentGroupMultipliers = new Float32Array([2.5, 1.25, 3.2, 1.4, 2.5, 2.8, 0.5]);
    constructor() { }
    static processCollision(vehicle, damageIntensity, contact, worldUp) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        PhysicsValidation.requireNonNegative(damageIntensity, "damageIntensity");
        contact.validate();
        if (!worldUp.isFinite || worldUp.lengthSquared() <= 0.0000001)
            throw new RangeError("worldUp is invalid.");
        if (damageIntensity <= 0)
            return;
        const config = vehicle.physics.damage;
        config.validate();
        const damage = vehicle.state.auxiliary.damage;
        const body = vehicle.state.body;
        const bodyConfig = vehicle.physics.body;
        const minimumIntensity = bodyConfig.mass / 1500 * 25;
        const collisionComponent = contact.component !== VehicleCollisionComponent.default ? contact.component : VehicleDamageSolver.resolveCollisionComponent(vehicle, contact.point);
        damage.impactSequence += 1;
        damage.lastImpactIntensity = damageIntensity;
        damage.lastMinimumIntensity = minimumIntensity;
        damage.lastHealthLoss = 0;
        damage.lastCollisionComponent = collisionComponent;
        damage.lastDamageComponent = VehicleDamageComponent.none;
        damage.lastComponentState = 0;
        const vehicleUp = body.transform.basis.transformDirection(vehicle.geometry.localUpAxis);
        const staticGroundContact = !contact.counterpartIsDynamic && PhysicsVector3.dot(contact.normal, vehicleUp) > 0.6;
        if (staticGroundContact) {
            damage.lastResult = VehicleDamageResultKind.groundContactRejected;
            return;
        }
        if (damageIntensity <= minimumIntensity) {
            damage.lastResult = VehicleDamageResultKind.belowIntensityThreshold;
            return;
        }
        const linearPerStep = PhysicsVector3.divide(body.linearVelocity, config.referenceStepsPerSecond);
        if (PhysicsVector3.dot(vehicleUp, worldUp) > 0 || linearPerStep.lengthSquared() > 0.3)
            VehicleDamageSolver.applyCollisionComponentDamage(vehicle, contact, collisionComponent, damageIntensity);
        const healthLoss = (damageIntensity - minimumIntensity) * config.collisionDamageMultiplier * 0.6;
        if (healthLoss > 0) {
            const playerHealthLoss = healthLoss / 2;
            const previousHealth = damage.health;
            damage.health -= playerHealthLoss;
            if (damage.health <= 0 && previousHealth > 0)
                damage.health = 1;
            damage.lastHealthLoss = previousHealth - damage.health;
        }
        if (damage.health < 250 && damage.engineStatus < 225)
            damage.engineStatus = 225;
        damage.lastResult = VehicleDamageResultKind.applied;
        vehicle.state.damage = Math.max(0, config.fullHealth - damage.health);
    }
    static burstTyre(vehicle, wheelIndex, physicalEffect) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (!Number.isInteger(wheelIndex) || wheelIndex < 0 || wheelIndex >= vehicle.state.wheels.length)
            throw new RangeError("wheelIndex is invalid.");
        const wheel = vehicle.state.wheels[wheelIndex];
        if (wheel === undefined)
            throw new TypeError("Wheel entry cannot be null.");
        if (wheel.tyreState !== VehicleTyreState.intact)
            return false;
        wheel.tyreState = VehicleTyreState.burst;
        if (!physicalEffect)
            return true;
        const config = vehicle.physics.damage;
        const damage = vehicle.state.auxiliary.damage;
        const basis = vehicle.state.body.transform.basis;
        const right = basis.transformDirection(vehicle.geometry.localRightAxis);
        const forward = basis.transformDirection(vehicle.geometry.localForwardAxis);
        const moveRandom = damage.nextDeterministicRandom(-config.burstPhysicalImpulsePerReferenceStep, config.burstPhysicalImpulsePerReferenceStep);
        const turnRandom = damage.nextDeterministicRandom(-config.burstPhysicalImpulsePerReferenceStep, config.burstPhysicalImpulsePerReferenceStep);
        vehicle.body.applyImpulse(PhysicsVector3.multiply(right, moveRandom * config.referenceStepsPerSecond));
        const turnForce = PhysicsVector3.multiply(right, turnRandom * vehicle.physics.body.angularMass);
        const center = basis.transformDirection(vehicle.physics.body.centerOfMass);
        const angularDelta = PhysicsVector3.multiply(PhysicsVector3.divide(PhysicsVector3.cross(PhysicsVector3.subtract(forward, center), turnForce), vehicle.physics.body.angularMass), config.referenceStepsPerSecond);
        vehicle.state.body.angularVelocity = PhysicsVector3.add(vehicle.state.body.angularVelocity, angularDelta);
        vehicle.body.wake();
        return true;
    }
    static progressWheelDamage(vehicle, wheelIndex) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (!Number.isInteger(wheelIndex) || wheelIndex < 0 || wheelIndex >= vehicle.state.wheels.length)
            throw new RangeError("wheelIndex is invalid.");
        const wheel = vehicle.state.wheels[wheelIndex];
        if (wheel === undefined)
            throw new TypeError("Wheel entry cannot be null.");
        if (wheel.tyreState === VehicleTyreState.missing)
            return false;
        wheel.tyreState = wheel.tyreState + 1;
        return true;
    }
    static applyBurstAndMissingWheelState(vehicle, contacts) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        VehicleDamageSolver.validateWheelContacts(vehicle, contacts);
        const damage = vehicle.state.auxiliary.damage;
        const config = vehicle.physics.damage;
        const forward = vehicle.state.body.transform.basis.transformDirection(vehicle.geometry.localForwardAxis);
        const forwardSpeed = Math.abs(PhysicsVector3.dot(PhysicsVector3.divide(vehicle.state.body.linearVelocity, config.referenceStepsPerSecond), forward));
        for (let index = 0; index < contacts.length; index += 1) {
            const tyre = vehicle.state.wheels[index]?.tyreState;
            const contact = contacts[index];
            if (contact === undefined)
                continue;
            if (tyre === VehicleTyreState.missing)
                contact.compression = 1;
            else if (tyre === VehicleTyreState.burst) {
                const randomMaximum = Math.trunc(forwardSpeed * 40) + 98;
                if (damage.nextDeterministicRandom(0, randomMaximum) < 100) {
                    const wheel = vehicle.geometry.wheels[index];
                    if (wheel === undefined)
                        continue;
                    const remaining = (wheel.suspensionLineLength - wheel.suspensionSpringLength) / wheel.suspensionLineLength;
                    contact.compression = Math.min(1, contact.compression + remaining / 4);
                }
            }
        }
    }
    static capture(vehicle) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (vehicle.state.wheels.length < 4)
            throw new Error("Damage capture requires four wheels.");
        const d = vehicle.state.auxiliary.damage;
        return new VehicleDamageFrame(d.health, d.engineStatus, d.impactSequence, d.lastResult, d.lastImpactIntensity, d.lastMinimumIntensity, d.lastHealthLoss, d.lastCollisionComponent, d.lastDamageComponent, d.lastComponentState, vehicle.state.wheels[0]?.tyreState, vehicle.state.wheels[1]?.tyreState, vehicle.state.wheels[2]?.tyreState, vehicle.state.wheels[3]?.tyreState);
    }
    static applyCollisionComponentDamage(vehicle, contact, component, intensity) {
        switch (component) {
            case VehicleCollisionComponent.bonnet:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.bonnet, intensity * 4);
                break;
            case VehicleCollisionComponent.boot:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.boot, intensity * 4);
                break;
            case VehicleCollisionComponent.frontBumper:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontBumper, intensity * 4);
                VehicleDamageSolver.applyFrontBumperSecondaryDamage(vehicle, contact, intensity);
                break;
            case VehicleCollisionComponent.rearBumper:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.rearBumper, intensity * 4);
                VehicleDamageSolver.applyRearBumperSecondaryDamage(vehicle, contact, intensity);
                break;
            case VehicleCollisionComponent.frontLeftDoor:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontLeftDoor, intensity * 4);
                break;
            case VehicleCollisionComponent.frontRightDoor:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontRightDoor, intensity * 4);
                break;
            case VehicleCollisionComponent.rearLeftDoor:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.rearLeftDoor, intensity * 4);
                break;
            case VehicleCollisionComponent.rearRightDoor:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.rearRightDoor, intensity * 4);
                break;
            case VehicleCollisionComponent.frontLeftWing:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontLeftWing, intensity * 4);
                break;
            case VehicleCollisionComponent.frontRightWing:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontRightWing, intensity * 4);
                break;
            case VehicleCollisionComponent.windscreen:
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.windscreen, intensity * 4);
                break;
        }
    }
    static applyFrontBumperSecondaryDamage(vehicle, contact, intensity) {
        const damage = vehicle.state.auxiliary.damage;
        const local = VehicleDamageSolver.getLocalRightRatio(vehicle, contact.point);
        const right = vehicle.state.body.transform.basis.transformDirection(vehicle.geometry.localRightAxis);
        const directionRight = PhysicsVector3.dot(contact.normal, right);
        const mass = vehicle.physics.body.mass;
        if (local > 0.7 || local > 0.5 && directionRight < -0.5 && mass * 0.35 < intensity)
            VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontRightWing, intensity * 4);
        else if (local > -0.7 || local > -0.5 && directionRight > 0.5 && mass * 0.35 < intensity)
            VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.frontLeftWing, intensity * 4);
        if (damage.getPanel(5) !== VehiclePartDamageState.intact && mass * 0.2 < intensity)
            VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.bonnet, intensity * 4);
        if (damage.getPanel(5) >= VehiclePartDamageState.damaged && mass * 0.2 < intensity)
            VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.windscreen, intensity * 4);
    }
    static applyRearBumperSecondaryDamage(vehicle, contact, intensity) {
        const damage = vehicle.state.auxiliary.damage;
        const mass = vehicle.physics.body.mass;
        if (vehicle.physics.damage.usesVanRearDoors && mass * 0.35 < intensity) {
            const local = VehicleDamageSolver.getLocalRightRatio(vehicle, contact.point);
            if (local > 0.1)
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.rearRightDoor, intensity * 4);
            else if (local < -0.1)
                VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.rearLeftDoor, intensity * 4);
        }
        if (damage.getPanel(6) < VehiclePartDamageState.damaged)
            VehicleDamageSolver.applyDamage(vehicle, VehicleDamageComponent.boot, intensity * 4);
    }
    static applyDamage(vehicle, component, intensityValue) {
        const damage = vehicle.state.auxiliary.damage;
        const group = VehicleDamageSolver.getComponentGroup(component);
        let intensity = intensityValue * VehicleDamageSolver.componentGroupMultipliers[group.group];
        if (component === VehicleDamageComponent.windscreen)
            intensity *= 0.6;
        if (intensity <= vehicle.physics.damage.damageThreshold)
            return false;
        let changed = false;
        if (group.group === 0)
            changed = VehicleDamageSolver.progressPanelDamage(damage, group.relativeIndex);
        else if (group.group === 1)
            changed = VehicleDamageSolver.progressWheelDamage(vehicle, group.relativeIndex);
        else if (group.group === 2 || group.group === 3 || group.group === 4)
            changed = VehicleDamageSolver.progressDoorDamage(damage, group.relativeIndex);
        else if (group.group === 5) {
            damage.smashLight(group.relativeIndex);
            changed = VehicleDamageSolver.progressPanelDamage(damage, group.relativeIndex);
        }
        damage.lastDamageComponent = component;
        damage.lastComponentState = VehicleDamageSolver.getComponentState(vehicle, group.group, group.relativeIndex);
        return changed;
    }
    static progressPanelDamage(damage, panel) {
        const current = damage.getPanel(panel);
        if (current === VehiclePartDamageState.damaged) {
            const chance = panel === 4 ? 2 : 8;
            if (damage.nextDeterministicRandom(0, chance) !== 0)
                return false;
        }
        else if (current === VehiclePartDamageState.openedDamaged)
            return false;
        damage.setPanel(panel, current + 1);
        return true;
    }
    static progressDoorDamage(damage, door) {
        const current = damage.getDoor(door);
        if (current === VehiclePartDamageState.intact || current === VehiclePartDamageState.opened) {
            damage.setDoor(door, VehiclePartDamageState.damaged);
            return true;
        }
        if (current === VehiclePartDamageState.damaged) {
            damage.setDoor(door, VehiclePartDamageState.openedDamaged);
            return true;
        }
        if (current === VehiclePartDamageState.openedDamaged) {
            if (damage.nextDeterministicRandom(0, 8) !== 0)
                return false;
            damage.setDoor(door, VehiclePartDamageState.missing);
            return true;
        }
        return false;
    }
    static getComponentGroup(component) {
        if (component >= VehicleDamageComponent.frontLeftWheel && component <= VehicleDamageComponent.rearRightWheel)
            return new ComponentGroup(1, component - 1);
        if (component === VehicleDamageComponent.bonnet)
            return new ComponentGroup(3, 0);
        if (component === VehicleDamageComponent.boot)
            return new ComponentGroup(4, 1);
        if (component >= VehicleDamageComponent.frontLeftDoor && component <= VehicleDamageComponent.rearRightDoor)
            return new ComponentGroup(2, component - VehicleDamageComponent.bonnet);
        if (component >= VehicleDamageComponent.frontLeftWing && component <= VehicleDamageComponent.windscreen)
            return new ComponentGroup(5, component - VehicleDamageComponent.frontLeftWing);
        if (component === VehicleDamageComponent.frontBumper || component === VehicleDamageComponent.rearBumper)
            return new ComponentGroup(0, component - VehicleDamageComponent.frontLeftWing);
        return new ComponentGroup(6, 0);
    }
    static getComponentState(vehicle, group, relative) { const damage = vehicle.state.auxiliary.damage; if (group === 0 || group === 5)
        return damage.getPanel(relative); if (group === 1)
        return vehicle.state.wheels[relative]?.tyreState ?? 0; if (group === 2 || group === 3 || group === 4)
        return damage.getDoor(relative); return 0; }
    static resolveCollisionComponent(vehicle, point) {
        const body = vehicle.state.body;
        const basis = body.transform.basis;
        const offset = PhysicsVector3.subtract(point, body.transform.position);
        const right = basis.transformDirection(vehicle.geometry.localRightAxis);
        const forward = basis.transformDirection(vehicle.geometry.localForwardAxis);
        const up = basis.transformDirection(vehicle.geometry.localUpAxis);
        const center = vehicle.geometry.boundsCenter;
        const half = vehicle.geometry.boundsHalfExtents;
        const halfWidth = Math.max(Math.abs(center.x - half.x), Math.abs(center.x + half.x));
        const halfLength = Math.max(Math.abs(center.z - half.z), Math.abs(center.z + half.z));
        const height = Math.max(Math.abs(center.y - half.y), Math.abs(center.y + half.y));
        const x = halfWidth > 0.0001 ? PhysicsVector3.dot(offset, right) / halfWidth : 0;
        const y = halfLength > 0.0001 ? PhysicsVector3.dot(offset, forward) / halfLength : 0;
        const z = height > 0.0001 ? PhysicsVector3.dot(offset, up) / height : 0;
        if (y >= 0.68)
            return z > 0.2 ? VehicleCollisionComponent.bonnet : VehicleCollisionComponent.frontBumper;
        if (y <= -0.68)
            return z > 0.15 ? VehicleCollisionComponent.boot : VehicleCollisionComponent.rearBumper;
        if (z > 0.58 && y > 0)
            return VehicleCollisionComponent.windscreen;
        if (x < -0.55)
            return y >= 0 ? VehicleCollisionComponent.frontLeftDoor : VehicleCollisionComponent.rearLeftDoor;
        if (x > 0.55)
            return y >= 0 ? VehicleCollisionComponent.frontRightDoor : VehicleCollisionComponent.rearRightDoor;
        return VehicleCollisionComponent.default;
    }
    static getLocalRightRatio(vehicle, point) { const center = vehicle.geometry.boundsCenter; const half = vehicle.geometry.boundsHalfExtents; const width = Math.max(Math.abs(center.x - half.x), Math.abs(center.x + half.x)); if (width <= 0.0001)
        return 0; const right = vehicle.state.body.transform.basis.transformDirection(vehicle.geometry.localRightAxis); return PhysicsVector3.dot(PhysicsVector3.subtract(point, vehicle.state.body.transform.position), right) / width; }
    static validateWheelContacts(vehicle, contacts) { if (contacts === null || contacts === undefined)
        throw new TypeError("contacts is required."); if (contacts.length !== vehicle.state.wheels.length || contacts.length !== vehicle.geometry.wheels.length)
        throw new RangeError("Damage wheel contact counts do not match."); for (let index = 0; index < contacts.length; index += 1) {
        const contact = contacts[index];
        if (contact === undefined)
            throw new TypeError("Contact entry cannot be null.");
        contact.validate(index);
    } }
}
