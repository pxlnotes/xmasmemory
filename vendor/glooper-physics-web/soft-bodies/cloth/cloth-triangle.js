export class ClothTriangle {
    firstParticleIndex;
    secondParticleIndex;
    thirdParticleIndex;
    constructor(firstParticleIndex, secondParticleIndex, thirdParticleIndex) {
        this.firstParticleIndex = firstParticleIndex;
        this.secondParticleIndex = secondParticleIndex;
        this.thirdParticleIndex = thirdParticleIndex;
        if (!Number.isInteger(firstParticleIndex) || firstParticleIndex < 0) {
            throw new RangeError("firstParticleIndex is invalid.");
        }
        if (!Number.isInteger(secondParticleIndex) || secondParticleIndex < 0) {
            throw new RangeError("secondParticleIndex is invalid.");
        }
        if (!Number.isInteger(thirdParticleIndex) || thirdParticleIndex < 0) {
            throw new RangeError("thirdParticleIndex is invalid.");
        }
        if (firstParticleIndex === secondParticleIndex ||
            firstParticleIndex === thirdParticleIndex ||
            secondParticleIndex === thirdParticleIndex) {
            throw new RangeError("A cloth triangle requires three distinct particles.");
        }
    }
}
