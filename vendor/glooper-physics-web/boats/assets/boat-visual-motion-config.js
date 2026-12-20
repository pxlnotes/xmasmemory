import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
export var BoatVisualMotionKind;
(function (BoatVisualMotionKind) {
    BoatVisualMotionKind[BoatVisualMotionKind["propeller"] = 0] = "propeller";
    BoatVisualMotionKind[BoatVisualMotionKind["rudder"] = 1] = "rudder";
})(BoatVisualMotionKind || (BoatVisualMotionKind = {}));
export class BoatVisualMotionConfig {
    maximumPropellerSpeed = 12;
    spinAcceleration = 16;
    coastDeceleration = 6;
    validate() {
        PhysicsValidation.requireNonNegative(this.maximumPropellerSpeed, "maximumPropellerSpeed");
        PhysicsValidation.requirePositive(this.spinAcceleration, "spinAcceleration");
        PhysicsValidation.requirePositive(this.coastDeceleration, "coastDeceleration");
    }
}
export class BoatVisualMotionBinding {
    partIndex = 0;
    kind = BoatVisualMotionKind.propeller;
    rotationAxis = PhysicsVector3.unitZ;
    pivot = PhysicsVector3.zero;
    angleMultiplier = 1;
    validate(partCount) {
        if (!Number.isInteger(this.partIndex) || this.partIndex < 0 || this.partIndex >= partCount ||
            (this.kind !== BoatVisualMotionKind.propeller && this.kind !== BoatVisualMotionKind.rudder))
            throw new RangeError("Boat motion binding has an invalid part or kind.");
        if (!this.rotationAxis.isFinite || Math.abs(Math.fround(this.rotationAxis.lengthSquared() - 1)) > Math.fround(0.001) ||
            !this.pivot.isFinite || !Number.isFinite(this.angleMultiplier))
            throw new RangeError("Boat motion binding axis/pivot/multiplier is invalid.");
    }
}
