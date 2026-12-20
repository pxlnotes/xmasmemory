import { DepthFormat } from "./depth-format.js";
export class DepthTexture2D {
    graphicsDevice;
    width;
    height;
    depthFormat;
    resource;
    disposed = false;
    constructor(graphicsDevice, width, height, depthFormat, resource) {
        this.graphicsDevice = graphicsDevice;
        this.width = width;
        this.height = height;
        this.depthFormat = depthFormat;
        this.resource = resource;
    }
    static createRenderTargetDepthTexture(graphicsDevice, width, height, depthFormat, resource) {
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        if (resource === undefined || resource === null) {
            throw new TypeError("resource cannot be null.");
        }
        return new DepthTexture2D(graphicsDevice, width, height, depthFormat, resource);
    }
    /** @internal */
    get isDisposed() { return this.disposed; }
    bind(textureSlot = 0) {
        this.throwIfDisposed();
        this.resource.bind(textureSlot);
    }
    unbind(textureSlot = 0) {
        this.throwIfDisposed();
        this.resource.unbind(textureSlot);
    }
    dispose() {
        if (!this.disposed) {
            throw new Error("Render-target depth textures are owned by RenderTarget2D.");
        }
    }
    /** @internal */
    markDisposedFromRenderTarget() {
        this.width = 0;
        this.height = 0;
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("DepthTexture2D has been disposed.");
    }
}
