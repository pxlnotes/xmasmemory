import { WEBGPU_GPU_TIMING_CONFIG as CONFIG } from "./webgpu-gpu-timing-config.js";
import { WEBGPU_RENDER_CONFIG as RENDER_CONFIG } from "./webgpu-render-config.js";
export class WebGpuGpuFrameTimer {
    graphicsDevice;
    querySet;
    resolveBuffer;
    readbackBuffers = [];
    readbackStates = [];
    completedSamples = [];
    passCount = 0;
    frameNumber = 0;
    nextReadbackSlot = 0;
    skippedSampleCount = 0;
    enabled = false;
    disposed = false;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
        if (!this.isGpuFrameTimingSupported)
            return;
        const queryCount = CONFIG.maximumPassCount * CONFIG.timestampsPerPass;
        const byteLength = queryCount * CONFIG.bytesPerTimestamp;
        this.querySet = graphicsDevice.device.createQuerySet({ label: "GLooper GPU timestamps",
            type: "timestamp", count: queryCount });
        this.resolveBuffer = graphicsDevice.device.createBuffer({ label: "GLooper timestamp resolve",
            size: byteLength, usage: RENDER_CONFIG.bufferUsageQueryResolve |
                RENDER_CONFIG.bufferUsageCopySource });
        for (let index = 0; index < CONFIG.readbackSlotCount; index += 1) {
            this.readbackBuffers.push(graphicsDevice.device.createBuffer({
                label: `GLooper timestamp readback ${index}`, size: byteLength,
                usage: RENDER_CONFIG.bufferUsageMapRead | RENDER_CONFIG.bufferUsageCopyDestination
            }));
            this.readbackStates.push({ busy: false, frameNumber: 0, queryCount: 0 });
        }
    }
    get isGpuFrameTimingSupported() {
        return this.graphicsDevice.capabilities.supportsTimestampQuery;
    }
    get gpuFrameTimingEnabled() { return this.enabled; }
    set gpuFrameTimingEnabled(value) {
        if (value && !this.isGpuFrameTimingSupported)
            throw new Error("WebGPU timestamp-query is not supported by this adapter.");
        this.enabled = value;
    }
    get skippedGpuFrameTimingSampleCount() { return this.skippedSampleCount; }
    beginFrame(frameNumber) { this.passCount = 0; this.frameNumber = frameNumber; }
    createPassTimestampWrites() {
        if (!this.enabled || this.querySet === undefined)
            return undefined;
        if (this.passCount >= CONFIG.maximumPassCount) {
            this.skippedSampleCount += 1;
            return undefined;
        }
        const first = this.passCount * CONFIG.timestampsPerPass;
        this.passCount += 1;
        return { querySet: this.querySet, beginningOfPassWriteIndex: first,
            endOfPassWriteIndex: first + 1 };
    }
    resolve(encoder) {
        if (!this.enabled || this.passCount === 0 || this.querySet === undefined ||
            this.resolveBuffer === undefined)
            return undefined;
        const slot = this.nextReadbackSlot;
        const state = this.readbackStates[slot];
        const buffer = this.readbackBuffers[slot];
        if (state === undefined || buffer === undefined || state.busy) {
            this.skippedSampleCount += 1;
            return undefined;
        }
        const queryCount = this.passCount * CONFIG.timestampsPerPass;
        const byteLength = queryCount * CONFIG.bytesPerTimestamp;
        encoder.resolveQuerySet(this.querySet, 0, queryCount, this.resolveBuffer, 0);
        encoder.copyBufferToBuffer(this.resolveBuffer, 0, buffer, 0, byteLength);
        state.busy = true;
        state.frameNumber = this.frameNumber;
        state.queryCount = queryCount;
        this.nextReadbackSlot = (slot + 1) % this.readbackBuffers.length;
        return slot;
    }
    collectAfterSubmit(slot) {
        if (slot === undefined)
            return;
        const buffer = this.readbackBuffers[slot];
        const state = this.readbackStates[slot];
        if (buffer === undefined || state === undefined)
            return;
        void buffer.mapAsync(RENDER_CONFIG.mapModeRead).then(() => {
            if (this.disposed)
                return;
            const values = new BigUint64Array(buffer.getMappedRange());
            let elapsed = 0n;
            for (let index = 0; index + 1 < state.queryCount; index += CONFIG.timestampsPerPass) {
                const begin = values[index] ?? 0n, end = values[index + 1] ?? begin;
                if (end >= begin)
                    elapsed += end - begin;
            }
            if (this.completedSamples.length >= CONFIG.maximumCompletedSamples) {
                this.completedSamples.shift();
                this.skippedSampleCount += 1;
            }
            this.completedSamples.push({ frameNumber: state.frameNumber,
                elapsedNanoseconds: Number(elapsed) });
            buffer.unmap();
            state.busy = false;
        }).catch(() => { if (!this.disposed) {
            state.busy = false;
            this.skippedSampleCount += 1;
        } });
    }
    tryDequeueGpuFrameTime() {
        if (this.completedSamples.length === 0)
            return undefined;
        return this.completedSamples.shift();
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.querySet?.destroy();
        this.resolveBuffer?.destroy();
        for (let index = 0; index < this.readbackBuffers.length; index += 1) {
            const buffer = this.readbackBuffers[index];
            const state = this.readbackStates[index];
            if (buffer !== undefined) {
                if (state?.busy === true)
                    buffer.unmap();
                buffer.destroy();
            }
        }
        this.readbackBuffers.length = 0;
        this.readbackStates.length = 0;
        this.completedSamples.length = 0;
    }
}
