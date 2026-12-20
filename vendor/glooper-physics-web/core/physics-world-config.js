import { PhysicsValidation } from "./physics-validation.js";
import { PhysicsVector3 } from "./physics-vector3.js";
export class PhysicsWorldConfig {
    fixedTimeStepSeconds = Math.fround(1 / 30);
    maximumSubSteps = 8;
    maximumFrameDeltaSeconds = Math.fround(0.25);
    gravity = new PhysicsVector3(0, -9.81, 0);
    maximumBodies = 1024;
    maximumJoints = 256;
    maximumContactsPerPair = 8;
    solverIterations = 8;
    contactTolerance = Math.fround(0.0005);
    penetrationSlop = Math.fround(0.001);
    positionCorrectionPercent = Math.fround(0.35);
    restitutionVelocityThreshold = Math.fround(1);
    linearSleepThreshold = Math.fround(0.02);
    angularSleepThreshold = Math.fround(0.02);
    sleepDelaySeconds = Math.fround(0.5);
    enableContinuousStaticTriangleCollision = false;
    continuousCollisionSamples = 8;
    continuousCollisionRefinementIterations = 5;
    validate() {
        PhysicsValidation.requirePositive(this.fixedTimeStepSeconds, "fixedTimeStepSeconds");
        if (!Number.isInteger(this.maximumSubSteps) || this.maximumSubSteps <= 0) {
            throw new RangeError("maximumSubSteps must be a positive integer.");
        }
        PhysicsValidation.requirePositive(this.maximumFrameDeltaSeconds, "maximumFrameDeltaSeconds");
        if (!this.gravity.isFinite)
            throw new RangeError("gravity must be finite.");
        PhysicsWorldConfig.requirePositiveInteger(this.maximumBodies, "maximumBodies");
        PhysicsWorldConfig.requirePositiveInteger(this.maximumJoints, "maximumJoints");
        PhysicsWorldConfig.requirePositiveInteger(this.maximumContactsPerPair, "maximumContactsPerPair");
        PhysicsWorldConfig.requirePositiveInteger(this.solverIterations, "solverIterations");
        PhysicsValidation.requireNonNegative(this.contactTolerance, "contactTolerance");
        PhysicsValidation.requireNonNegative(this.penetrationSlop, "penetrationSlop");
        PhysicsValidation.requireUnit(this.positionCorrectionPercent, "positionCorrectionPercent");
        PhysicsValidation.requireNonNegative(this.restitutionVelocityThreshold, "restitutionVelocityThreshold");
        PhysicsValidation.requireNonNegative(this.linearSleepThreshold, "linearSleepThreshold");
        PhysicsValidation.requireNonNegative(this.angularSleepThreshold, "angularSleepThreshold");
        PhysicsValidation.requireNonNegative(this.sleepDelaySeconds, "sleepDelaySeconds");
        PhysicsWorldConfig.requirePositiveInteger(this.continuousCollisionSamples, "continuousCollisionSamples");
        PhysicsWorldConfig.requirePositiveInteger(this.continuousCollisionRefinementIterations, "continuousCollisionRefinementIterations");
    }
    static requirePositiveInteger(value, parameterName) {
        if (!Number.isInteger(value) || value <= 0) {
            throw new RangeError(`${parameterName} must be a positive integer.`);
        }
    }
}
