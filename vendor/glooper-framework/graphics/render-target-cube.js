import { TextureCube } from "./texture-cube.js";
import { SurfaceFormat } from "./surface-format.js";
import { SurfaceFormatUsage } from "./surface-format-usage.js";
import { DepthFormat } from "./depth-format.js";
export class RenderTargetCube {
    graphicsDevice;
    size;
    surfaceFormat;
    depthFormat;
    disposed = false;
    /** @internal */
    backendResource;
    colorTexture;
    get levelCount() { return this.colorTexture.levelCount; }
    constructor(graphicsDevice, size, mipMap, surfaceFormat = SurfaceFormat.color, depthFormat = DepthFormat.none) {
        this.graphicsDevice = graphicsDevice;
        this.size = size;
        this.surfaceFormat = surfaceFormat;
        this.depthFormat = depthFormat;
        TextureCube.validateCreation(graphicsDevice, size, surfaceFormat);
        if (depthFormat !== DepthFormat.none && depthFormat !== DepthFormat.depth24)
            throw new RangeError("Invalid depth format.");
        if (!graphicsDevice.graphicsCapabilities.supportsRenderTargetCube ||
            !graphicsDevice.supportsSurfaceFormat(surfaceFormat, SurfaceFormatUsage.texture | SurfaceFormatUsage.renderTarget)) {
            throw new Error("Cube render targets are not supported for this format.");
        }
        const resource = graphicsDevice.createRenderTargetCubeResource(size, mipMap, surfaceFormat, depthFormat);
        let color;
        try {
            color = new TextureCube(graphicsDevice, size, mipMap, surfaceFormat, resource.colorTextureResource);
            this.backendResource = resource;
            this.colorTexture = color;
            graphicsDevice.registerRenderTargetCube(this);
        }
        catch (error) {
            try {
                resource.dispose();
            }
            finally {
                color?.markDisposedFromRenderTarget();
            }
            throw error;
        }
    }
    dispose() {
        if (this.disposed)
            return;
        try {
            if (this.graphicsDevice.isRenderTargetBound(this))
                this.graphicsDevice.setRenderTarget(undefined);
        }
        finally {
            try {
                this.backendResource.dispose();
            }
            finally {
                this.colorTexture.markDisposedFromRenderTarget();
                this.disposed = true;
                this.graphicsDevice.unregisterRenderTargetCube(this);
            }
        }
    }
    /** @internal */
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("RenderTargetCube has been disposed.");
        this.colorTexture.throwIfDisposed();
    }
}
