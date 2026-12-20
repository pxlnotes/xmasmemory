import { VertexArray } from "./vertex-array.js";
/** Owns only a separate vertex layout; mesh and instance buffers remain borrowed. */
export class ModelMeshPartInstanceBinding {
    owner;
    graphicsDevice;
    instances;
    vertexArray;
    disposed = false;
    /** @internal */
    constructor(owner, graphicsDevice, vertices, indices, vertexAttributes, instances, attributes) {
        this.owner = owner;
        this.graphicsDevice = graphicsDevice;
        this.instances = instances;
        this.vertexArray = new VertexArray(graphicsDevice);
        try {
            try {
                this.vertexArray.bind();
                vertices.bind();
                indices.bind();
                for (let i = 0; i < vertexAttributes.length; i += 1) {
                    const a = vertexAttributes[i];
                    this.vertexArray.addAttribute(a.index, a.componentCount, vertices.vertexStride, a.offset, a.normalized);
                }
                for (let i = 0; i < attributes.length; i += 1) {
                    const a = attributes[i];
                    this.vertexArray.addInstancedAttribute(instances, a.index, a.componentCount, a.offset, a.normalized);
                }
            }
            finally {
                try {
                    vertices.unbind();
                }
                finally {
                    this.vertexArray.unbind();
                }
            }
        }
        catch (error) {
            this.vertexArray.dispose();
            throw error;
        }
    }
    /** @internal */
    validate(owner, count) {
        if (this.disposed)
            throw new Error("Instance binding has been disposed.");
        if (owner !== this.owner)
            throw new Error("Instance binding belongs to another mesh part.");
        this.graphicsDevice.validateResourceAccess();
        this.instances.throwIfDisposed();
        if (!Number.isInteger(count) || count < 0 || count > this.instances.uploadedInstanceCount) {
            throw new RangeError("Instance count exceeds the uploaded payload.");
        }
    }
    /** @internal */
    bind() { this.vertexArray.bind(); }
    /** @internal */
    unbind() { this.vertexArray.unbind(); }
    dispose() {
        if (this.disposed)
            return;
        this.graphicsDevice.validateResourceAccess();
        try {
            this.vertexArray.dispose();
        }
        finally {
            this.disposed = true;
            this.owner.unregisterInstanceBinding(this);
        }
    }
}
