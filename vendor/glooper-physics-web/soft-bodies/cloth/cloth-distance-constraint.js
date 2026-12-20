import { PhysicsValidation } from "../../core/physics-validation.js";
import { ClothConstraintKind } from "./cloth-constraint-kind.js";
export class ClothDistanceConstraint {
    firstParticleIndex;
    secondParticleIndex;
    restLength;
    compliance;
    kind;
    constructor(firstParticleIndex, secondParticleIndex, restLength, compliance, kind) {
        this.firstParticleIndex = firstParticleIndex;
        this.secondParticleIndex = secondParticleIndex;
        this.restLength = restLength;
        this.compliance = compliance;
        this.kind = kind;
        if (!Number.isInteger(firstParticleIndex) || firstParticleIndex < 0) {
            throw new RangeError("firstParticleIndex is invalid.");
        }
        if (!Number.isInteger(secondParticleIndex) || secondParticleIndex < 0 ||
            secondParticleIndex === firstParticleIndex) {
            throw new RangeError("secondParticleIndex is invalid.");
        }
        PhysicsValidation.requirePositive(restLength, "restLength");
        PhysicsValidation.requireNonNegative(compliance, "compliance");
    }
}
