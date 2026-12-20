export class GameTime {
    totalGameTimeMsValue = 0;
    elapsedGameTimeMsValue = 0;
    isRunningSlowly = false;
    get totalGameTimeMs() { return this.totalGameTimeMsValue; }
    set totalGameTimeMs(value) {
        if (!Number.isFinite(value)) {
            throw new RangeError("totalGameTimeMs must be finite.");
        }
        this.totalGameTimeMsValue = value;
    }
    get elapsedGameTimeMs() { return this.elapsedGameTimeMsValue; }
    set elapsedGameTimeMs(value) {
        if (!Number.isFinite(value)) {
            throw new RangeError("elapsedGameTimeMs must be finite.");
        }
        this.elapsedGameTimeMsValue = value;
    }
}
