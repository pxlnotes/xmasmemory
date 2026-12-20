import { PhysicsValidation } from "../core/physics-validation.js";
export class AircraftReferenceUnits {
    referenceStepsPerSecond;
    constructor(referenceStepsPerSecond) {
        PhysicsValidation.requirePositive(referenceStepsPerSecond, "referenceStepsPerSecond");
        this.referenceStepsPerSecond = Math.fround(referenceStepsPerSecond);
    }
    toReferenceTime(seconds) { return Math.fround(seconds * this.rate); }
    toReferenceVelocity(value) { return Math.fround(value / this.rate); }
    toMetersPerSecond(value) { return Math.fround(value * this.rate); }
    toRadiansPerSecond(value) { return Math.fround(value * this.rate); }
    toReferenceAngularVelocity(value) { return Math.fround(value / this.rate); }
    toMetersPerSecondSquared(value) { return Math.fround(Math.fround(value * this.rate) * this.rate); }
    toNewtonSeconds(value) { return Math.fround(value * this.rate); }
    toAngularImpulse(value) { return Math.fround(value * this.rate); }
    get rate() {
        PhysicsValidation.requirePositive(this.referenceStepsPerSecond, "referenceStepsPerSecond");
        return this.referenceStepsPerSecond;
    }
}
