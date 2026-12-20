import { PhysicsVector3 } from "../../core/physics-vector3.js";
export class ClothAttachment {
    particleIndex;
    targetPosition;
    enabled = true;
    constructor(particleIndex, targetPosition) {
        this.particleIndex = particleIndex;
        this.targetPosition = targetPosition;
        if (!Number.isInteger(particleIndex) || particleIndex < 0) {
            throw new RangeError("particleIndex is invalid.");
        }
        if (!targetPosition.isFinite)
            throw new RangeError("targetPosition must be finite.");
    }
    /** @internal */
    static create(particleIndex, targetPosition) {
        return new ClothAttachment(particleIndex, targetPosition);
    }
}
