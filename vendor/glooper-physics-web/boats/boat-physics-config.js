import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { RigidBodyConfig } from "../rigid-bodies/rigid-body-config.js";
import { VehicleGeometryConfig } from "../vehicles/vehicle-geometry-config.js";
import { BoatPropulsionConfig } from "./boat-propulsion-config.js";
export class BoatPhysicsConfig {
    body = new RigidBodyConfig();
    geometry = new VehicleGeometryConfig();
    referenceStepsPerSecond = 50;
    gravityMetersPerSecondSquared = 20;
    propulsion = null;
    buoyancyPerReferenceStepSquared = 1;
    immersionDamping = 3;
    waterResistanceForce = 1;
    moveResistance = new PhysicsVector3(0.8, 0.999, 0.998);
    turnResistance = new PhysicsVector3(0.85, 0.96, 0.98);
    buoyancyMinimum = PhysicsVector3.negate(PhysicsVector3.one);
    buoyancyMaximum = PhysicsVector3.one;
    volumeDistribution = [1, 1, 1, 1, 1, 1, 1, 1, 1];
    constructor() {
        this.geometry.localUpAxis = PhysicsVector3.unitY;
        this.geometry.localForwardAxis = PhysicsVector3.unitZ;
    }
    validate() {
        if (this.body == null || this.geometry == null)
            throw new TypeError("Boat body and geometry are required.");
        this.body.validate();
        this.geometry.validate();
        this.propulsion?.validate();
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requirePositive(this.gravityMetersPerSecondSquared, "gravityMetersPerSecondSquared");
        PhysicsValidation.requirePositive(this.buoyancyPerReferenceStepSquared, "buoyancyPerReferenceStepSquared");
        PhysicsValidation.requireNonNegative(this.immersionDamping, "immersionDamping");
        PhysicsValidation.requireNonNegative(this.waterResistanceForce, "waterResistanceForce");
        const minimum = this.buoyancyMinimum;
        const maximum = this.buoyancyMaximum;
        if (!minimum.isFinite || !maximum.isFinite || maximum.x <= minimum.x ||
            maximum.y <= minimum.y || maximum.z <= minimum.z)
            throw new RangeError("Invalid buoyancy envelope.");
        BoatPhysicsConfig.validateResistance(this.moveResistance);
        BoatPhysicsConfig.validateResistance(this.turnResistance);
        if (this.volumeDistribution == null || this.volumeDistribution.length !== 9)
            throw new RangeError("A hull requires nine volume weights.");
        for (let i = 0; i < 9; i++)
            PhysicsValidation.requirePositive(this.volumeDistribution[i], "volumeDistribution");
        if (this.body.isKinematic || this.geometry.wheels.length !== 0)
            throw new RangeError("A passive boat is dynamic and has no suspension wheels.");
    }
    static validateResistance(value) {
        if (!value.isFinite || value.x <= 0 || value.y <= 0 || value.z <= 0 ||
            value.x > 1 || value.y > 1 || value.z > 1)
            throw new RangeError("Resistance must be in (0,1].");
    }
}
