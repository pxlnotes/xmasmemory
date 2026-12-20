export class WebGpuPresentationStatus {
    wasRequested;
    requestedInterval;
    isSupported;
    wasApplied;
    reportedInterval;
    constructor(wasRequested, requestedInterval, isSupported, wasApplied, reportedInterval) {
        this.wasRequested = wasRequested;
        this.requestedInterval = requestedInterval;
        this.isSupported = isSupported;
        this.wasApplied = wasApplied;
        this.reportedInterval = reportedInterval;
    }
    get isVerified() {
        return this.wasRequested && this.isSupported && this.wasApplied &&
            this.reportedInterval !== undefined && this.reportedInterval === this.requestedInterval;
    }
    static notRequested() {
        return new WebGpuPresentationStatus(false, 0, false, false, undefined);
    }
    /** @internal */
    static requested(requestedInterval, isSupported, wasApplied, reportedInterval) {
        return new WebGpuPresentationStatus(true, requestedInterval, isSupported, wasApplied, reportedInterval);
    }
}
