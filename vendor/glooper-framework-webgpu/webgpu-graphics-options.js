/** Opt-in resource representation. Omitted options preserve existing applications' depth format. */
export class WebGpuGraphicsOptions {
    copyableDepthTargets;
    constructor(copyableDepthTargets = false) {
        this.copyableDepthTargets = copyableDepthTargets;
        if (typeof copyableDepthTargets !== "boolean")
            throw new TypeError("copyableDepthTargets must be boolean.");
        Object.freeze(this);
    }
}
