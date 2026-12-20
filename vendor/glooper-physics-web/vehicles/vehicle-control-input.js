import { PhysicsValidation } from "../core/physics-validation.js";
export class VehicleControlInput {
    throttle;
    brake;
    steering;
    handbrake;
    secondarySteering;
    constructor(throttle, brake, steering, handbrake, secondarySteering = 0) {
        this.throttle = throttle;
        this.brake = brake;
        this.steering = steering;
        this.handbrake = handbrake;
        this.secondarySteering = secondarySteering;
    }
    validate() {
        PhysicsValidation.requireSignedUnit(this.throttle, "throttle");
        PhysicsValidation.requireUnit(this.brake, "brake");
        PhysicsValidation.requireSignedUnit(this.steering, "steering");
        PhysicsValidation.requireSignedUnit(this.secondarySteering, "secondarySteering");
    }
}
