import { PhysicsValidation } from "../core/physics-validation.js";
export class HelicopterControlInput {
    engineOn;
    wheelBrake;
    collective;
    pitch;
    roll;
    yaw;
    constructor(collective = 0, pitch = 0, roll = 0, yaw = 0, engineOn = false, wheelBrake = false) {
        this.engineOn = engineOn;
        this.wheelBrake = wheelBrake;
        PhysicsValidation.requireSignedUnit(collective, "collective");
        PhysicsValidation.requireSignedUnit(pitch, "pitch");
        PhysicsValidation.requireSignedUnit(roll, "roll");
        PhysicsValidation.requireSignedUnit(yaw, "yaw");
        this.collective = Math.fround(collective);
        this.pitch = Math.fround(pitch);
        this.roll = Math.fround(roll);
        this.yaw = Math.fround(yaw);
    }
    static get neutral() { return new HelicopterControlInput(); }
}
