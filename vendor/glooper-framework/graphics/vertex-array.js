export class VertexArray {
    graphicsDevice;
    resource;
    disposed = false;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        this.resource = graphicsDevice.createVertexArrayResource();
    }
    bind() {
        this.throwIfDisposed();
        this.resource.bind();
    }
    unbind() {
        this.throwIfDisposed();
        this.resource.unbind();
    }
    addAttribute(index, size, stride, offset, normalized = false) {
        this.throwIfDisposed();
        this.resource.addAttribute(index, size, stride, offset, normalized);
    }
    addInstancedAttribute(instanceBuffer, index, size, offset, normalized = false) {
        this.throwIfDisposed();
        instanceBuffer.throwIfDisposed();
        if (instanceBuffer.graphicsDevice !== this.graphicsDevice) {
            throw new Error("VertexArray and InstanceBuffer use different devices.");
        }
        if (size < 1 || size > 4 || offset < 0 ||
            offset > instanceBuffer.instanceStride - size * 4) {
            throw new RangeError("Instanced vertex attribute is invalid.");
        }
        if (this.graphicsDevice.maximumVertexAttributes > 0 &&
            index >= this.graphicsDevice.maximumVertexAttributes) {
            throw new RangeError("index exceeds the graphics device attribute limit.");
        }
        const instancedResource = this.resource;
        if (instancedResource.addInstancedAttribute === undefined) {
            throw new Error("The graphics backend does not support instanced attributes.");
        }
        instancedResource.addInstancedAttribute(instanceBuffer.backendResource, index, size, instanceBuffer.instanceStride, offset, normalized);
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.resource.dispose();
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("VertexArray has been disposed.");
        }
    }
}
