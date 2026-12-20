import { WEBGPU_RENDER_CONFIG } from "./webgpu-render-config.js";
import { WebGpuBufferStorage } from "./webgpu-buffer-storage.js";
export class WebGpuVertexBufferResource {
    graphicsDevice;
    storage;
    disposed = false;
    constructor(graphicsDevice, vertexCount, vertexStride) {
        this.graphicsDevice = graphicsDevice;
        if (!Number.isInteger(vertexCount) || vertexCount < 0 ||
            !Number.isInteger(vertexStride) || vertexStride <= 0) {
            throw new RangeError("Vertex buffer count and stride are invalid.");
        }
        const byteSize = vertexCount * vertexStride;
        if (!Number.isSafeInteger(byteSize) ||
            byteSize > graphicsDevice.capabilities.maximumBufferSize) {
            throw new RangeError("Vertex buffer size exceeds the WebGPU device limit.");
        }
        const allocatedSize = Math.max(WEBGPU_RENDER_CONFIG.minimumBufferSize, byteSize);
        this.storage = new WebGpuBufferStorage(graphicsDevice, allocatedSize, WEBGPU_RENDER_CONFIG.bufferUsageVertex, "GLooper vertex buffer");
    }
    get gpuBuffer() {
        this.throwIfDisposed();
        return this.storage.buffer;
    }
    get device() { return this.graphicsDevice; }
    bind() {
        this.throwIfDisposed();
        this.graphicsDevice.bindVertexBuffer(this);
    }
    unbind() {
        this.throwIfDisposed();
        this.graphicsDevice.unbindVertexBuffer(this);
    }
    setData(data, _dynamic = false) {
        this.throwIfDisposed();
        if (data === undefined || data === null)
            throw new TypeError("data cannot be null.");
        if (data.byteLength % WEBGPU_RENDER_CONFIG.bufferAlignment !== 0) {
            throw new RangeError("Vertex upload size must be four-byte aligned.");
        }
        if (data.byteLength > this.graphicsDevice.capabilities.maximumBufferSize) {
            throw new RangeError("Vertex upload exceeds the WebGPU device limit.");
        }
        this.storage.write(data);
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.graphicsDevice.unbindVertexBuffer(this);
        this.storage.dispose();
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("WebGpuVertexBufferResource has been disposed.");
        }
    }
}
