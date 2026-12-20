export class GraphicsDeviceManager {
    platform;
    synchronizeWithVerticalRetraceValue = true;
    verticalSynchronizationWasConfigured = false;
    constructor(platform) {
        this.platform = platform;
        if (platform === undefined || platform === null) {
            throw new TypeError("platform cannot be null.");
        }
    }
    get synchronizeWithVerticalRetrace() {
        return this.synchronizeWithVerticalRetraceValue;
    }
    set synchronizeWithVerticalRetrace(value) {
        this.synchronizeWithVerticalRetraceValue = value;
        this.verticalSynchronizationWasConfigured = true;
    }
    createAsync(window) {
        if (window === undefined || window === null) {
            throw new TypeError("window cannot be null.");
        }
        if (this.verticalSynchronizationWasConfigured &&
            "requestVerticalSynchronization" in this.platform) {
            const request = this.platform.requestVerticalSynchronization;
            if (typeof request === "function") {
                request.call(this.platform, this.synchronizeWithVerticalRetraceValue);
            }
        }
        return this.platform.createGraphicsDeviceAsync(window);
    }
}
