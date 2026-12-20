import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
import { WebGpuBufferStorage } from "./webgpu-buffer-storage.js";
export class WebGpuIndexBufferResource {
    graphicsDevice;
    storage;
    formatValue = "uint32";
    indexCountValue = 0;
    disposed = false;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
        this.storage = new WebGpuBufferStorage(graphicsDevice, CONFIG.minimumBufferSize, CONFIG.bufferUsageIndex, "GLooper index buffer");
    }
    get device() { return this.graphicsDevice; }
    get gpuBuffer() { this.throwIfDisposed(); return this.storage.buffer; }
    get format() { return this.formatValue; }
    get indexCount() { this.throwIfDisposed(); return this.indexCountValue; }
    bind() {
        this.throwIfDisposed();
        this.graphicsDevice.bindIndexBuffer(this);
    }
    setData(data) {
        this.throwIfDisposed();
        if (data === undefined || data === null)
            throw new TypeError("data cannot be null.");
        let upload;
        if (data instanceof Uint32Array) {
            upload = data;
            this.formatValue = "uint32";
        }
        else if (data instanceof Uint16Array) {
            upload = data;
            this.formatValue = "uint16";
        }
        else {
            const expanded = new Uint16Array(data.length);
            for (let index = 0; index < data.length; index += 1)
                expanded[index] = data[index] ?? 0;
            upload = expanded;
            this.formatValue = "uint16";
        }
        if (upload.byteLength === 0) {
            this.indexCountValue = 0;
            this.bind();
            return;
        }
        this.storage.write(upload);
        this.indexCountValue = upload.length;
        this.bind();
    }
    dispose() {
        if (this.disposed)
            return;
        this.graphicsDevice.unbindIndexBuffer(this);
        this.storage.dispose();
        this.disposed = true;
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU index buffer is disposed."); }
}
