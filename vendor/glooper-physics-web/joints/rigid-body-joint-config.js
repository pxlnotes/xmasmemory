import { PhysicsBasis } from "../core/physics-transform.js";
import { PHYSICS_NUMERIC_CONTRACT } from "../core/physics-id.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyJointAngularConstraintMode } from "./rigid-body-joint-angular-constraint-mode.js";
export class RigidBodyJointConfig {
    name = "";
    firstLocalAnchor = PhysicsVector3.zero;
    secondLocalAnchor = PhysicsVector3.zero;
    firstLocalFrame = PhysicsBasis.identity;
    secondLocalFrame = PhysicsBasis.identity;
    angularConstraintMode = RigidBodyJointAngularConstraintMode.eulerLimits;
    minimumAnglesRadians = PhysicsVector3.zero;
    maximumAnglesRadians = PhysicsVector3.zero;
    maximumSwingAngleRadians = Math.fround(Math.PI);
    maximumRelativeAngularSpeedRadiansPerSecond = PHYSICS_NUMERIC_CONTRACT.floatMaximum;
    collideConnected = false;
    validate() {
        if (!this.firstLocalAnchor.isFinite)
            throw new RangeError("firstLocalAnchor must be finite.");
        if (!this.secondLocalAnchor.isFinite)
            throw new RangeError("secondLocalAnchor must be finite.");
        validateFrame(this.firstLocalFrame, "firstLocalFrame");
        validateFrame(this.secondLocalFrame, "secondLocalFrame");
        if (!Number.isInteger(this.angularConstraintMode) ||
            this.angularConstraintMode < RigidBodyJointAngularConstraintMode.eulerLimits ||
            this.angularConstraintMode > RigidBodyJointAngularConstraintMode.swingConeAroundFrameY) {
            throw new RangeError("angularConstraintMode is invalid.");
        }
        if (!this.minimumAnglesRadians.isFinite) {
            throw new RangeError("minimumAnglesRadians must be finite.");
        }
        if (!this.maximumAnglesRadians.isFinite) {
            throw new RangeError("maximumAnglesRadians must be finite.");
        }
        PhysicsValidation.requireNonNegative(this.maximumSwingAngleRadians, "maximumSwingAngleRadians");
        if (this.maximumSwingAngleRadians > Math.fround(Math.PI)) {
            throw new RangeError("maximumSwingAngleRadians exceeds PI.");
        }
        PhysicsValidation.requirePositive(this.maximumRelativeAngularSpeedRadiansPerSecond, "maximumRelativeAngularSpeedRadiansPerSecond");
        if (this.minimumAnglesRadians.x > this.maximumAnglesRadians.x ||
            this.minimumAnglesRadians.y > this.maximumAnglesRadians.y ||
            this.minimumAnglesRadians.z > this.maximumAnglesRadians.z) {
            throw new RangeError("Every minimum joint angle must be less than or equal to its maximum angle.");
        }
    }
}
function validateFrame(frame, parameterName) {
    if (!frame.isFinite || !frame.isOrthonormal(0.002)) {
        throw new RangeError(`${parameterName} must be orthonormal.`);
    }
}
