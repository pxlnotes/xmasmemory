import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
export class RigidBodyControlConfig {
    referenceStepsPerSecond = 50;
    gravityAcceleration = new PhysicsVector3(0, -20, 0);
    vehicleAngularResistancePerUpdate = Math.fround(0.99);
    localUpAxis = PhysicsVector3.unitY;
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        if (!this.gravityAcceleration.isFinite) {
            throw new RangeError("gravityAcceleration must be finite.");
        }
        PhysicsValidation.requireUnit(this.vehicleAngularResistancePerUpdate, "vehicleAngularResistancePerUpdate");
        if (!this.localUpAxis.isFinite || this.localUpAxis.lengthSquared() <= 0.0000001) {
            throw new RangeError("localUpAxis must be finite and non-zero.");
        }
    }
}
export class RigidBodyControlInput {
    deltaSeconds;
    airResistance;
    applyGravity;
    usesCollision;
    isVehicle;
    isSimpleStatus;
    isAttached;
    infiniteMass;
    disableMoveForce;
    disableTurnForce;
    disableVerticalForce;
    applyExtraVehicleAirResistance;
    vehicleAirResistanceMultiplier;
    constructor(deltaSeconds, airResistance, applyGravity, usesCollision, isVehicle, isSimpleStatus, isAttached, infiniteMass, disableMoveForce, disableTurnForce, disableVerticalForce, applyExtraVehicleAirResistance = false, vehicleAirResistanceMultiplier = 1) {
        this.deltaSeconds = deltaSeconds;
        this.airResistance = airResistance;
        this.applyGravity = applyGravity;
        this.usesCollision = usesCollision;
        this.isVehicle = isVehicle;
        this.isSimpleStatus = isSimpleStatus;
        this.isAttached = isAttached;
        this.infiniteMass = infiniteMass;
        this.disableMoveForce = disableMoveForce;
        this.disableTurnForce = disableTurnForce;
        this.disableVerticalForce = disableVerticalForce;
        this.applyExtraVehicleAirResistance = applyExtraVehicleAirResistance;
        this.vehicleAirResistanceMultiplier = vehicleAirResistanceMultiplier;
    }
    validate() {
        PhysicsValidation.requireNonNegative(this.deltaSeconds, "deltaSeconds");
        PhysicsValidation.requireFinite(this.airResistance, "airResistance");
        PhysicsValidation.requireFinite(this.vehicleAirResistanceMultiplier, "vehicleAirResistanceMultiplier");
    }
}
export class RigidBodyControlStepResult {
    processed;
    frictionMerged;
    gravityApplied;
    airResistanceApplied;
    constructor(processed, frictionMerged, gravityApplied, airResistanceApplied) {
        this.processed = processed;
        this.frictionMerged = frictionMerged;
        this.gravityApplied = gravityApplied;
        this.airResistanceApplied = airResistanceApplied;
    }
}
export class RigidBodyControlSolver {
    constructor() { }
    static resolve(body, config, input) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        input.validate();
        const state = body.state;
        state.hasContact = false;
        state.hasHitWall = false;
        if (input.isSimpleStatus) {
            state.validate();
            return new RigidBodyControlStepResult(false, false, false, false);
        }
        state.linearVelocity = PhysicsVector3.add(state.linearVelocity, state.frictionLinearVelocity);
        state.angularVelocity = PhysicsVector3.add(state.angularVelocity, state.frictionAngularVelocity);
        state.frictionLinearVelocity = PhysicsVector3.zero;
        state.frictionAngularVelocity = PhysicsVector3.zero;
        let gravityApplied = false;
        let airResistanceApplied = false;
        if (!input.isAttached || input.infiniteMass) {
            gravityApplied = RigidBodyControlSolver.applyGravity(body, config, input);
            airResistanceApplied = RigidBodyControlSolver.applyAirResistance(body, config, input);
        }
        state.validate();
        return new RigidBodyControlStepResult(true, true, gravityApplied, airResistanceApplied);
    }
    static applyGravity(body, config, input) {
        if (!input.applyGravity || input.disableMoveForce)
            return false;
        const state = body.state;
        if (!input.infiniteMass) {
            if (!input.usesCollision)
                return false;
            state.linearVelocity = PhysicsVector3.add(state.linearVelocity, PhysicsVector3.multiply(config.gravityAcceleration, input.deltaSeconds));
            return true;
        }
        if (input.disableTurnForce)
            return false;
        const localUp = PhysicsVector3.normalize(config.localUpAxis);
        const center = body.config.centerOfMass;
        const verticalCenter = PhysicsVector3.dot(center, localUp);
        const effectiveAngularMass = body.config.angularMass +
            verticalCenter * body.config.mass * verticalCenter * 0.5;
        let point = state.transform.basis.transformDirection(center);
        let gravityImpulse = PhysicsVector3.multiply(config.gravityAcceleration, body.config.mass * input.deltaSeconds);
        if (input.disableVerticalForce) {
            const worldUp = PhysicsVector3.normalize(state.transform.basis.transformDirection(localUp));
            point = PhysicsVector3.subtract(point, PhysicsVector3.multiply(worldUp, PhysicsVector3.dot(point, worldUp)));
            gravityImpulse = PhysicsVector3.subtract(gravityImpulse, PhysicsVector3.multiply(worldUp, PhysicsVector3.dot(gravityImpulse, worldUp)));
        }
        state.angularVelocity = PhysicsVector3.add(state.angularVelocity, PhysicsVector3.divide(PhysicsVector3.cross(point, gravityImpulse), effectiveAngularMass));
        return true;
    }
    static applyAirResistance(body, config, input) {
        const state = body.state;
        const referenceTimeStep = input.deltaSeconds * config.referenceStepsPerSecond;
        if (input.airResistance <= 0.1 || input.isVehicle) {
            let speedMagnitude = state.linearVelocity.length() /
                config.referenceStepsPerSecond * input.airResistance;
            if (input.applyExtraVehicleAirResistance && input.isVehicle) {
                speedMagnitude *= input.vehicleAirResistanceMultiplier;
            }
            const linearFactor = Math.pow(1 - speedMagnitude, referenceTimeStep);
            state.linearVelocity = PhysicsVector3.multiply(state.linearVelocity, linearFactor);
            state.angularVelocity = PhysicsVector3.multiply(state.angularVelocity, config.vehicleAngularResistancePerUpdate);
            return true;
        }
        const resistanceFactor = Math.pow(input.airResistance, referenceTimeStep);
        state.linearVelocity = PhysicsVector3.multiply(state.linearVelocity, resistanceFactor);
        state.angularVelocity = PhysicsVector3.multiply(state.angularVelocity, resistanceFactor);
        return true;
    }
}
