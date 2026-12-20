import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
/** Pooled upload generations: already encoded draws keep their own immutable buffer version. */
export class WebGpuBufferStorage {
    graphics;
    usage;
    label;
    buffers = [];
    sizes = [];
    referenced = [];
    current = 0;
    disposed = false;
    padding = new Uint8Array(0);
    constructor(graphics, size, usage, label) {
        this.graphics = graphics;
        this.usage = usage;
        this.label = label;
        this.add(size);
    }
    get buffer() {
        this.requireLive();
        this.referenced[this.current] = this.graphics.instanceUploadEpoch;
        return this.buffers[this.current];
    }
    write(data) {
        this.requireLive();
        if (data.byteLength === 0)
            return;
        const length = Math.ceil(data.byteLength / CONFIG.bufferAlignment) * CONFIG.bufferAlignment;
        if (length > this.graphics.capabilities.maximumBufferSize)
            throw new RangeError("Buffer upload exceeds the WebGPU device limit.");
        let bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        if (length !== bytes.byteLength) {
            if (this.padding.length < length)
                this.padding = new Uint8Array(length);
            this.padding.set(bytes);
            this.padding.fill(0, bytes.byteLength, length);
            bytes = this.padding.subarray(0, length);
        }
        const old = this.current, oldSize = this.sizes[old], epoch = this.graphics.instanceUploadEpoch;
        if (this.referenced[old] === epoch || oldSize < length) {
            let next = -1;
            const required = Math.max(oldSize, length);
            for (let i = 0; i < this.buffers.length; i += 1)
                if (i !== old && this.referenced[i] !== epoch && this.sizes[i] >= required) {
                    next = i;
                    break;
                }
            if (next < 0)
                next = this.add(required);
            this.current = next;
            // Partial uploads retain the untouched suffix of the previous generation.
            if (length < oldSize) {
                this.graphics.encodeTextureOperation(encoder => encoder.copyBufferToBuffer(this.buffers[old], length, this.buffers[next], length, oldSize - length));
                // The copy itself also holds both generations, even before either is drawn.
                this.referenced[old] = epoch;
                this.referenced[next] = epoch;
            }
        }
        this.graphics.device.queue.writeBuffer(this.buffers[this.current], 0, bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }
    add(size) {
        size = Math.max(CONFIG.minimumBufferSize, Math.ceil(size / CONFIG.bufferAlignment) * CONFIG.bufferAlignment);
        if (!Number.isSafeInteger(size) || size > this.graphics.capabilities.maximumBufferSize)
            throw new RangeError("Buffer allocation exceeds the WebGPU device limit.");
        const buffer = this.graphics.device.createBuffer({ label: this.label, size,
            usage: this.usage | CONFIG.bufferUsageCopyDestination | CONFIG.bufferUsageCopySource });
        const index = this.buffers.length;
        this.buffers.push(buffer);
        this.sizes.push(size);
        this.referenced.push(-1);
        return index;
    }
    dispose() {
        if (this.disposed)
            return;
        for (let i = 0; i < this.buffers.length; i += 1)
            this.graphics.retireGpuResource(this.buffers[i]);
        this.buffers.length = 0;
        this.sizes.length = 0;
        this.referenced.length = 0;
        this.disposed = true;
    }
    requireLive() { if (this.disposed)
        throw new Error("GPU buffer storage is disposed."); }
}
