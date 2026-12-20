import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
export class WebGpuInstanceBufferResource {
    graphicsDevice;
    instanceStride;
    snapshots = [];
    referencedEpochs = [];
    currentSnapshot = 0;
    byteCapacity;
    disposed = false;
    constructor(graphicsDevice, instanceCapacity, instanceStride) {
        this.graphicsDevice = graphicsDevice;
        this.instanceStride = instanceStride;
        if (!Number.isInteger(instanceCapacity) || instanceCapacity <= 0 ||
            !Number.isInteger(instanceStride) || instanceStride <= 0) {
            throw new RangeError("Instance buffer capacity and stride are invalid.");
        }
        this.byteCapacity = instanceCapacity * instanceStride;
        if (!Number.isSafeInteger(this.byteCapacity) ||
            this.byteCapacity > graphicsDevice.capabilities.maximumBufferSize) {
            throw new RangeError("Instance buffer size exceeds the WebGPU device limit.");
        }
        this.addSnapshot();
    }
    get device() { return this.graphicsDevice; }
    get gpuBuffer() {
        this.throwIfDisposed();
        // The encoder keeps this buffer handle, not a copy of its bytes. Protect
        // this version until the current command buffer has been submitted.
        this.referencedEpochs[this.currentSnapshot] = this.graphicsDevice.instanceUploadEpoch;
        return this.snapshots[this.currentSnapshot];
    }
    bind() { this.throwIfDisposed(); this.graphicsDevice.bindInstanceBuffer(this); }
    unbind() { this.throwIfDisposed(); this.graphicsDevice.unbindInstanceBuffer(this); }
    setData(data) {
        this.throwIfDisposed();
        if (data === undefined || data === null)
            throw new TypeError("data cannot be null.");
        if (data.byteLength > this.byteCapacity)
            throw new RangeError("Instance upload exceeds capacity.");
        if (data.byteLength % CONFIG.bufferAlignment !== 0) {
            throw new RangeError("Instance upload size must be four-byte aligned.");
        }
        if (data.byteLength === 0)
            return;
        const epoch = this.graphicsDevice.instanceUploadEpoch;
        let snapshot = this.currentSnapshot;
        if (this.referencedEpochs[snapshot] === epoch) {
            snapshot = CONFIG.unusedInstanceSnapshotEpoch;
            for (let index = 0; index < this.snapshots.length; index += 1) {
                if (this.referencedEpochs[index] !== epoch) {
                    snapshot = index;
                    break;
                }
            }
            if (snapshot < 0)
                snapshot = this.addSnapshot();
        }
        this.graphicsDevice.device.queue.writeBuffer(this.snapshots[snapshot], 0, data.buffer, data.byteOffset, data.byteLength);
        this.currentSnapshot = snapshot;
        this.graphicsDevice.recordInstanceBufferUpload(data.byteLength);
    }
    dispose() {
        if (this.disposed)
            return;
        this.graphicsDevice.unbindInstanceBuffer(this);
        for (let index = 0; index < this.snapshots.length; index += 1) {
            this.graphicsDevice.releaseInstanceSnapshot(this.snapshots[index]);
        }
        this.snapshots.length = 0;
        this.referencedEpochs.length = 0;
        this.disposed = true;
    }
    addSnapshot() {
        const buffer = this.graphicsDevice.device.createBuffer({ label: "GLooper instance buffer",
            size: Math.ceil(this.byteCapacity / CONFIG.bufferAlignment) * CONFIG.bufferAlignment,
            usage: CONFIG.bufferUsageVertex | CONFIG.bufferUsageCopyDestination });
        const index = this.snapshots.length;
        this.snapshots.push(buffer);
        this.referencedEpochs.push(CONFIG.unusedInstanceSnapshotEpoch);
        return index;
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU instance buffer is disposed."); }
}
