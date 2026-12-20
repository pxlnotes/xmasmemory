import { PhysicsVector3 as V } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsBoxConfig, PhysicsSphereConfig, PhysicsTriangleConfig } from "../collision/physics-collision-geometry.js";
export class AircraftWheelConfig {
    index = 0;
    name = "";
    localCenter = V.zero;
    suspensionStart = V.zero;
    suspensionEnd = V.zero;
    radiusMeters = 0;
    springLengthMeters = 0;
    brakeMultiplier = 1;
    steeringMultiplier = 0;
    validate() {
        if (!Number.isInteger(this.index) || this.index < 0 || this.name == null || this.name.trim().length === 0)
            throw new Error("Aircraft wheel index and name are required.");
        if (!this.localCenter.isFinite || !this.suspensionStart.isFinite || !this.suspensionEnd.isFinite)
            throw new Error("Aircraft wheel coordinates must be finite.");
        PhysicsValidation.requirePositive(this.radiusMeters, "radiusMeters");
        PhysicsValidation.requirePositive(this.springLengthMeters, "springLengthMeters");
        PhysicsValidation.requireNonNegative(this.brakeMultiplier, "brakeMultiplier");
        PhysicsValidation.requireFinite(this.steeringMultiplier, "steeringMultiplier");
        if (V.subtract(this.suspensionEnd, this.suspensionStart).lengthSquared() < Math.fround(this.springLengthMeters * this.springLengthMeters))
            throw new Error("Aircraft suspension probe is shorter than its spring travel.");
    }
}
export class AircraftGeometryConfig {
    boundsCenter = V.zero;
    boundsHalfExtents = V.zero;
    centerOfMass = V.zero;
    collisionBoxes = [];
    collisionSpheres = [];
    collisionTriangles = [];
    wheels = [];
    validate() {
        if (!this.boundsCenter.isFinite || !this.centerOfMass.isFinite)
            throw new Error("Aircraft geometry coordinates must be finite.");
        new PhysicsBoxConfig(this.boundsCenter, this.boundsHalfExtents).validate();
        if (this.collisionBoxes == null || this.collisionSpheres == null || this.collisionTriangles == null || this.wheels == null)
            throw new Error("Aircraft geometry arrays are required.");
        if (this.collisionBoxes.length === 0 && this.collisionSpheres.length === 0 && this.collisionTriangles.length === 0)
            throw new Error("Aircraft collision geometry cannot be empty.");
        for (let i = 0; i < this.collisionBoxes.length; i++)
            this.collisionBoxes[i].validate();
        for (let i = 0; i < this.collisionSpheres.length; i++)
            this.collisionSpheres[i].validate();
        for (let i = 0; i < this.collisionTriangles.length; i++)
            this.collisionTriangles[i].validate();
        for (let i = 0; i < this.wheels.length; i++) {
            const wheel = this.wheels[i];
            if (wheel == null || wheel.index !== i)
                throw new Error("Aircraft wheel indices must match array order.");
            wheel.validate();
            for (let j = 0; j < i; j++)
                if (wheel.name.toUpperCase() === this.wheels[j].name.toUpperCase())
                    throw new Error("Aircraft wheel names must be unique.");
        }
    }
}
