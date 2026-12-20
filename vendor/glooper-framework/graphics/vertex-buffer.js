import { requireInt32 } from "../math/numeric.js";
const FLOAT_SIZE_BYTES = 4;
export class VertexBuffer {
    resource;
    disposed = false;
    vertexCount;
    vertexStride;
    graphicsDevice;
    constructor(graphicsDevice, verticesOrCount, vertexStride = FLOAT_SIZE_BYTES) {
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        this.graphicsDevice = graphicsDevice;
        this.vertexCount = typeof verticesOrCount === "number"
            ? verticesOrCount
            : verticesOrCount.length;
        this.vertexStride = vertexStride;
        requireInt32(this.vertexCount, "vertexCount");
        requireInt32(this.vertexStride, "vertexStride");
        if (this.vertexCount < 0) {
            throw new RangeError("vertexCount cannot be negative.");
        }
        if (this.vertexStride <= 0) {
            throw new RangeError("vertexStride must be positive.");
        }
        this.resource = graphicsDevice.createVertexBufferResource(this.vertexCount, this.vertexStride);
        if (verticesOrCount instanceof Float32Array) {
            this.setData(verticesOrCount);
        }
    }
    bind() {
        this.throwIfDisposed();
        this.resource.bind();
    }
    unbind() {
        this.throwIfDisposed();
        this.resource.unbind();
    }
    setData(vertices, dynamic = false) {
        this.throwIfDisposed();
        if (vertices === undefined || vertices === null) {
            throw new TypeError("vertices cannot be null.");
        }
        if (vertices.byteLength % this.vertexStride !== 0) {
            throw new RangeError("Vertex payload size must be divisible by vertexStride.");
        }
        this.resource.setData(vertices, dynamic);
        this.vertexCount = vertices.byteLength / this.vertexStride;
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.resource.dispose();
        this.vertexCount = 0;
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("VertexBuffer has been disposed.");
        }
    }
}
