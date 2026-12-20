import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { VehicleGeometryConfig, VehicleWheelConfig } from "../vehicles/vehicle-geometry-config.js";
export class MotorcycleWheelConfig {
    localCenter = PhysicsVector3.zero;
    radiusMeters = 0;
}
export class MotorcycleGeometryConfig {
    collision = new VehicleGeometryConfig();
    wheels = [];
    supportProbes = [];
    validate() {
        if (this.collision == null || this.wheels == null || this.wheels.length !== 2 ||
            this.supportProbes == null || this.supportProbes.length !== 4)
            throw new RangeError("Motorcycle geometry requires two wheels and four support probes.");
        this.collision.validate();
        if (this.collision.collisionBoxes.length + this.collision.collisionSpheres.length + this.collision.collisionTriangles.length === 0)
            throw new RangeError("Motorcycle collision geometry is missing.");
        for (let i = 0; i < this.wheels.length; i++) {
            const wheel = this.wheels[i];
            if (wheel == null || !wheel.localCenter.isFinite)
                throw new RangeError("Invalid motorcycle wheel center.");
            PhysicsValidation.requirePositive(wheel.radiusMeters, "wheels");
        }
        for (let i = 0; i < this.supportProbes.length; i++) {
            const probe = this.supportProbes[i];
            if (probe == null || probe.index !== i)
                throw new RangeError("Motorcycle support indices must match array order.");
            probe.validate();
        }
    }
}
