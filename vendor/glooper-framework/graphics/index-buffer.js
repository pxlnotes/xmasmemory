export class IndexBuffer {
    graphicsDevice;
    resource;
    disposed = false;
    indexCount = 0;
    constructor(graphicsDevice, indices) {
        this.graphicsDevice = graphicsDevice;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        if (indices === undefined || indices === null) {
            throw new TypeError("indices cannot be null.");
        }
        this.resource = graphicsDevice.createIndexBufferResource();
        this.setData(indices);
    }
    bind() { this.throwIfDisposed(); this.resource.bind(); }
    setData(indices) {
        this.throwIfDisposed();
        if (indices === undefined || indices === null) {
            throw new TypeError("indices cannot be null.");
        }
        this.resource.setData(indices);
        this.indexCount = indices.length;
    }
    dispose() {
        if (this.disposed)
            return;
        this.resource.dispose();
        this.indexCount = 0;
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("IndexBuffer has been disposed.");
    }
}
