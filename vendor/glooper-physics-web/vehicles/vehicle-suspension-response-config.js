import { PhysicsValidation } from "../core/physics-validation.js";
export class VehicleSuspensionResponseConfig {
    referenceStepsPerSecond = 50;
    maximumReferenceTimeStep = 3;
    springImpulseScale = Math.fround(0.016);
    contactNormalDampingThreshold = Math.fround(0.35);
    dampingLimitPerReferenceStep = Math.fround(0.1);
    dampingLimitOfSpringImpulse = 2;
    doubleMassSpringScale = Math.fround(0.75);
    doubleMassDampingScale = 2;
    validate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        PhysicsValidation.requirePositive(this.maximumReferenceTimeStep, "maximumReferenceTimeStep");
        PhysicsValidation.requireNonNegative(this.springImpulseScale, "springImpulseScale");
        PhysicsValidation.requireFinite(this.contactNormalDampingThreshold, "contactNormalDampingThreshold");
        if (this.contactNormalDampingThreshold < -1 || this.contactNormalDampingThreshold > 1)
            throw new RangeError("contactNormalDampingThreshold is invalid.");
        PhysicsValidation.requireNonNegative(this.dampingLimitPerReferenceStep, "dampingLimitPerReferenceStep");
        PhysicsValidation.requireNonNegative(this.dampingLimitOfSpringImpulse, "dampingLimitOfSpringImpulse");
        PhysicsValidation.requireNonNegative(this.doubleMassSpringScale, "doubleMassSpringScale");
        PhysicsValidation.requireNonNegative(this.doubleMassDampingScale, "doubleMassDampingScale");
    }
}
