import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
export class WebGpuUniformBufferResource {
    graphicsDevice;
    byteSize;
    buffer;
    disposed = false;
    constructor(graphicsDevice, byteSize, label) {
        this.graphicsDevice = graphicsDevice;
        this.byteSize = byteSize;
        if (!Number.isInteger(byteSize) || byteSize <= 0)
            throw new RangeError("Uniform size is invalid.");
        if (byteSize > graphicsDevice.capabilities.maximumBufferSize) {
            throw new RangeError("Uniform size exceeds the WebGPU device limit.");
        }
        this.buffer = graphicsDevice.device.createBuffer({ label,
            size: Math.ceil(byteSize / 16) * 16,
            usage: CONFIG.bufferUsageUniform | CONFIG.bufferUsageCopyDestination });
    }
    get gpuBuffer() { this.throwIfDisposed(); return this.buffer; }
    setData(data, offset = 0) {
        this.throwIfDisposed();
        if (data === undefined || data === null)
            throw new TypeError("data cannot be null.");
        if (!Number.isInteger(offset) || offset < 0 || offset % CONFIG.bufferAlignment !== 0 ||
            data.byteLength % CONFIG.bufferAlignment !== 0) {
            throw new RangeError("Uniform uploads must be four-byte aligned.");
        }
        if (offset < 0 || offset + data.byteLength > this.byteSize)
            throw new RangeError("Uniform upload is outside the buffer.");
        if (data.byteLength === 0)
            return;
        this.graphicsDevice.device.queue.writeBuffer(this.buffer, offset, data.buffer, data.byteOffset, data.byteLength);
    }
    dispose() { if (this.disposed)
        return; this.graphicsDevice.retireGpuResource(this.buffer); this.disposed = true; }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU uniform buffer is disposed."); }
}
