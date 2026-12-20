import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
/** Non-blocking, one-generation query; pending results cannot be reused or mistaken for a new frame. */
export class WebGpuOcclusionQueryResource {
    graphics;
    querySet;
    resolveBuffer;
    readback;
    state = "idle";
    result = 0;
    failure;
    constructor(graphics) {
        this.graphics = graphics;
        this.querySet = graphics.device.createQuerySet({ label: "GLooper occlusion", type: "occlusion", count: 1 });
        this.resolveBuffer = graphics.device.createBuffer({ label: "GLooper occlusion resolve", size: 8, usage: CONFIG.bufferUsageQueryResolve | CONFIG.bufferUsageCopySource });
        this.readback = graphics.device.createBuffer({ label: "GLooper occlusion readback", size: 8, usage: CONFIG.bufferUsageCopyDestination | CONFIG.bufferUsageMapRead });
    }
    get isComplete() { this.requireLive(); if (this.failure !== undefined)
        throw this.failure; return this.state === "complete"; }
    get pixelCount() { if (!this.isComplete)
        throw new Error("Occlusion result is not ready."); return this.result; }
    begin() {
        this.requireLive();
        if (this.state === "active" || this.state === "pending")
            throw new Error("Occlusion query is already in flight.");
        this.graphics.beginOcclusionQuery(this);
        this.failure = undefined;
        this.state = "active";
    }
    end() {
        this.requireLive();
        if (this.state !== "active")
            throw new Error("Occlusion query is not active.");
        this.graphics.endOcclusionQuery(this, this.resolveBuffer, this.readback);
        this.state = "pending";
    }
    collectAfterSubmit() {
        if (this.state === "disposed")
            return;
        void this.readback.mapAsync(CONFIG.mapModeRead).then(() => {
            try {
                if (this.state === "disposed")
                    return;
                const samples = new BigUint64Array(this.readback.getMappedRange())[0];
                this.result = samples > BigInt(CONFIG.maximumInt32) ? CONFIG.maximumInt32 : Number(samples);
                this.state = "complete";
            }
            finally {
                this.readback.unmap();
            }
        }).catch((error) => {
            if (this.state === "disposed")
                return;
            this.failure = error instanceof Error ? error : new Error(String(error));
            this.state = "complete";
        });
    }
    dispose() {
        if (this.state === "disposed")
            return;
        if (this.state === "active")
            throw new Error("End an active occlusion query before disposing it.");
        this.state = "disposed";
        this.graphics.retireGpuResource(this.querySet);
        this.graphics.retireGpuResource(this.resolveBuffer);
        this.graphics.retireGpuResource(this.readback);
    }
    requireLive() { if (this.state === "disposed")
        throw new Error("Occlusion query is disposed."); }
}
