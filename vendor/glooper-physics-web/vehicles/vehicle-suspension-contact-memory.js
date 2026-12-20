import { PhysicsValidation } from "../core/physics-validation.js";
import { VehicleSuspensionSample } from "./vehicle-suspension-sampler.js";
export class VehicleSuspensionContactMemory {
    holdDurationSeconds;
    remainingSeconds;
    rememberedSamples;
    supportedWheelCount = 0;
    constructor(wheelCount, holdDurationSeconds) {
        this.holdDurationSeconds = holdDurationSeconds;
        if (!Number.isInteger(wheelCount) || wheelCount <= 0)
            throw new RangeError("wheelCount is invalid.");
        PhysicsValidation.requirePositive(holdDurationSeconds, "holdDurationSeconds");
        this.remainingSeconds = new Float32Array(wheelCount);
        this.rememberedSamples = new Array(wheelCount).fill(null);
    }
    get wheelCount() { return this.remainingSeconds.length; }
    get isAirborne() { return this.supportedWheelCount === 0; }
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        if (source.remainingSeconds.length !== this.remainingSeconds.length ||
            Math.abs(source.holdDurationSeconds - this.holdDurationSeconds) > Number.EPSILON) {
            throw new RangeError("Suspension contact-memory layouts do not match.");
        }
        this.remainingSeconds.set(source.remainingSeconds);
        for (let index = 0; index < this.rememberedSamples.length; index += 1) {
            this.rememberedSamples[index] = source.rememberedSamples[index] ?? null;
        }
        this.supportedWheelCount = source.supportedWheelCount;
    }
    initialize(samples) {
        this.validateSamples(samples);
        this.reset();
        for (let index = 0; index < samples.length; index += 1) {
            const sample = samples[index];
            if (sample === undefined || !sample.hasCurrentSupport)
                continue;
            this.remainingSeconds[index] = this.holdDurationSeconds;
            this.rememberedSamples[index] = sample;
            this.supportedWheelCount += 1;
        }
    }
    advance(samples, deltaSeconds) {
        this.validateSamples(samples);
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        let supported = 0;
        for (let index = 0; index < samples.length; index += 1) {
            const sample = samples[index];
            if (sample === undefined)
                throw new TypeError("Suspension sample entries cannot be null.");
            if (sample.hasCurrentSupport) {
                this.remainingSeconds[index] = this.holdDurationSeconds;
                this.rememberedSamples[index] = sample;
            }
            else {
                this.remainingSeconds[index] = Math.max(0, this.remainingSeconds[index] - deltaSeconds);
            }
            if (this.remainingSeconds[index] > 0)
                supported += 1;
        }
        this.supportedWheelCount = supported;
    }
    hasSupport(wheelIndex) { this.validateIndex(wheelIndex); return this.remainingSeconds[wheelIndex] > 0; }
    getRemainingSeconds(wheelIndex) { this.validateIndex(wheelIndex); return this.remainingSeconds[wheelIndex]; }
    getRememberedSample(wheelIndex) { this.validateIndex(wheelIndex); return this.rememberedSamples[wheelIndex] ?? null; }
    reset() { this.remainingSeconds.fill(0); this.rememberedSamples.fill(null); this.supportedWheelCount = 0; }
    validateSamples(samples) {
        if (samples === null || samples === undefined)
            throw new TypeError("samples is required.");
        if (samples.length !== this.remainingSeconds.length)
            throw new RangeError("Suspension sample count must match the contact-memory wheel count.");
    }
    validateIndex(wheelIndex) {
        if (!Number.isInteger(wheelIndex) || wheelIndex < 0 || wheelIndex >= this.remainingSeconds.length)
            throw new RangeError("wheelIndex is invalid.");
    }
}
