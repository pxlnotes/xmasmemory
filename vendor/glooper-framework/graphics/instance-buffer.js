import { requireInt32 } from "../math/numeric.js";
export class InstanceBuffer {
    graphicsDevice;
    capacity;
    instanceStride;
    resource;
    disposed = false;
    uploadedInstanceCount = 0;
    constructor(graphicsDevice, capacity, instanceStride) {
        this.graphicsDevice = graphicsDevice;
        this.capacity = capacity;
        this.instanceStride = instanceStride;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        requireInt32(capacity, "capacity");
        if (capacity <= 0) {
            throw new RangeError("capacity must be a positive integer.");
        }
        requireInt32(instanceStride, "instanceStride");
        if (instanceStride <= 0) {
            throw new RangeError("instanceStride must be a positive integer.");
        }
        if (!graphicsDevice.supportsInstancedDrawing) {
            throw new Error("The graphics device does not support instance buffers.");
        }
        this.resource = graphicsDevice.createInstanceBufferResource(capacity, instanceStride);
    }
    /** @internal */
    get backendResource() {
        this.throwIfDisposed();
        return this.resource;
    }
    bind() { this.throwIfDisposed(); this.resource.bind(); }
    unbind() { this.throwIfDisposed(); this.resource.unbind(); }
    setData(instances, instanceCount) {
        this.throwIfDisposed();
        if (instances === undefined || instances === null) {
            throw new TypeError("instances cannot be null.");
        }
        requireInt32(instanceCount, "instanceCount");
        if (instanceCount < 0 ||
            instanceCount > this.capacity) {
            throw new RangeError("instanceCount exceeds the buffer capacity.");
        }
        if (instances.byteLength !== instanceCount * this.instanceStride) {
            throw new Error("Instance payload size does not match instanceCount and stride.");
        }
        this.resource.setData(instances);
        this.uploadedInstanceCount = instanceCount;
    }
    dispose() {
        if (this.disposed)
            return;
        this.resource.dispose();
        this.uploadedInstanceCount = 0;
        this.disposed = true;
    }
    /** @internal */
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("InstanceBuffer has been disposed.");
    }
}
