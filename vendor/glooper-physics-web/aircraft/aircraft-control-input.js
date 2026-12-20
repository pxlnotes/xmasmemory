import { PhysicsValidation } from "../core/physics-validation.js";
export class AircraftControlInput {
    landingGearExtended;
    throttle;
    pitch;
    roll;
    yaw;
    wheelBrake;
    constructor(throttle, pitch, roll, yaw, wheelBrake, landingGearExtended) {
        this.landingGearExtended = landingGearExtended;
        PhysicsValidation.requireSignedUnit(throttle, "throttle");
        PhysicsValidation.requireSignedUnit(pitch, "pitch");
        PhysicsValidation.requireSignedUnit(roll, "roll");
        PhysicsValidation.requireSignedUnit(yaw, "yaw");
        PhysicsValidation.requireUnit(wheelBrake, "wheelBrake");
        this.throttle = Math.fround(throttle);
        this.pitch = Math.fround(pitch);
        this.roll = Math.fround(roll);
        this.yaw = Math.fround(yaw);
        this.wheelBrake = Math.fround(wheelBrake);
    }
    static get neutral() { return new AircraftControlInput(0, 0, 0, 0, 0, true); }
}
