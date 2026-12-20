import { physicsFloat } from "./physics-id.js";
import { PhysicsValidation } from "./physics-validation.js";
export class PhysicsFixedStepFrame {
    tickCount;
    fixedDeltaSeconds;
    interpolationAlpha;
    completedTickCount;
    droppedTickCount;
    constructor(tickCount, fixedDeltaSeconds, interpolationAlpha, completedTickCount, droppedTickCount) {
        this.tickCount = tickCount;
        this.fixedDeltaSeconds = fixedDeltaSeconds;
        this.interpolationAlpha = interpolationAlpha;
        this.completedTickCount = completedTickCount;
        this.droppedTickCount = droppedTickCount;
    }
}
export class PhysicsFixedStepClock {
    fixedDelta;
    maximumSubSteps;
    maximumFrameDeltaSeconds;
    accumulatorSeconds = 0;
    completedTicks = 0n;
    droppedTicks = 0n;
    constructor(config) {
        if (config === null || config === undefined) {
            throw new TypeError("config is required.");
        }
        config.validate();
        this.fixedDelta = config.fixedTimeStepSeconds;
        this.maximumSubSteps = config.maximumSubSteps;
        this.maximumFrameDeltaSeconds = config.maximumFrameDeltaSeconds;
    }
    get fixedDeltaSeconds() { return this.fixedDelta; }
    get completedTickCount() { return this.completedTicks; }
    get droppedTickCount() { return this.droppedTicks; }
    get interpolationAlpha() {
        return physicsFloat(Math.max(0, Math.min(1, this.accumulatorSeconds / this.fixedDelta)));
    }
    advance(elapsedSeconds) {
        if (!PhysicsValidation.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
            throw new RangeError("elapsedSeconds must be finite and non-negative.");
        }
        this.accumulatorSeconds += Math.min(elapsedSeconds, this.maximumFrameDeltaSeconds);
        const requestedTicks = Math.floor(this.accumulatorSeconds / this.fixedDelta + 1e-9);
        const tickCount = Math.min(requestedTicks, this.maximumSubSteps);
        if (requestedTicks > this.maximumSubSteps) {
            this.droppedTicks += BigInt(requestedTicks - this.maximumSubSteps);
            this.accumulatorSeconds %= this.fixedDelta;
        }
        else {
            this.accumulatorSeconds -= tickCount * this.fixedDelta;
        }
        this.completedTicks += BigInt(tickCount);
        return new PhysicsFixedStepFrame(tickCount, this.fixedDelta, this.interpolationAlpha, this.completedTicks, this.droppedTicks);
    }
    reset() {
        this.accumulatorSeconds = 0;
        this.completedTicks = 0n;
        this.droppedTicks = 0n;
    }
}
