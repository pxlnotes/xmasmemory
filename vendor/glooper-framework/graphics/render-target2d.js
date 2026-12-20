import { DepthFormat } from "./depth-format.js";
import { DepthTexture2D } from "./depth-texture2d.js";
import { SurfaceFormat } from "./surface-format.js";
import { Texture2D } from "./texture2d.js";
import { SurfaceFormatUsage } from "./surface-format-usage.js";
import { validateSurfaceFormat } from "./texture-data-validation.js";
export class RenderTarget2D {
    graphicsDevice;
    width;
    height;
    surfaceFormat;
    depthFormat;
    depthTextureEnabled;
    disposed = false;
    /** @internal */
    backendResource;
    colorTexture;
    depthTexture;
    constructor(graphicsDevice, width, height, surfaceFormat = SurfaceFormat.color, depthFormat = DepthFormat.none, depthTextureEnabled = false) {
        this.graphicsDevice = graphicsDevice;
        this.width = width;
        this.height = height;
        this.surfaceFormat = surfaceFormat;
        this.depthFormat = depthFormat;
        this.depthTextureEnabled = depthTextureEnabled;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        requireInt32(width, "width");
        requireInt32(height, "height");
        if (width <= 0)
            throw new RangeError("width must be positive.");
        if (height <= 0)
            throw new RangeError("height must be positive.");
        graphicsDevice.validateResourceCreation();
        validateSurfaceFormat(surfaceFormat);
        // Preserve the established two-format route; additions require an explicit backend capability.
        if (surfaceFormat !== SurfaceFormat.color && surfaceFormat !== SurfaceFormat.rg32Float &&
            !graphicsDevice.supportsSurfaceFormat(surfaceFormat, SurfaceFormatUsage.texture | SurfaceFormatUsage.renderTarget)) {
            throw new Error("The backend does not support this render-target format.");
        }
        if (depthFormat !== DepthFormat.none && depthFormat !== DepthFormat.depth24) {
            throw new RangeError("depthFormat is outside the supported range.");
        }
        if (depthTextureEnabled && depthFormat !== DepthFormat.depth24) {
            throw new Error("A sampleable depth texture requires DepthFormat.depth24.");
        }
        const resource = graphicsDevice.createRenderTargetResource(width, height, surfaceFormat, depthFormat, depthTextureEnabled);
        let colorTexture;
        let depthTexture;
        try {
            colorTexture = Texture2D.createRenderTargetTexture(graphicsDevice, width, height, surfaceFormat, resource.colorTextureResource);
            if (depthTextureEnabled) {
                const sampleable = resource;
                if (sampleable.depthTextureResource === undefined) {
                    throw new Error("The backend did not expose the requested depth texture.");
                }
                depthTexture = DepthTexture2D.createRenderTargetDepthTexture(graphicsDevice, width, height, depthFormat, sampleable.depthTextureResource);
            }
            this.backendResource = resource;
            this.colorTexture = colorTexture;
            this.depthTexture = depthTexture;
            graphicsDevice.registerRenderTarget(this);
        }
        catch (error) {
            resource.dispose();
            colorTexture?.markDisposedFromRenderTarget();
            depthTexture?.markDisposedFromRenderTarget();
            throw error;
        }
    }
    /** @internal */
    throwIfDisposed() {
        if (this.disposed || this.colorTexture.isDisposed ||
            this.depthTexture?.isDisposed === true) {
            throw new Error("RenderTarget2D has been disposed.");
        }
    }
    dispose() {
        if (this.disposed)
            return;
        try {
            if (this.graphicsDevice.isRenderTargetBound(this)) {
                this.graphicsDevice.setRenderTarget(undefined);
            }
        }
        finally {
            try {
                this.backendResource.dispose();
            }
            finally {
                this.colorTexture.markDisposedFromRenderTarget();
                this.depthTexture?.markDisposedFromRenderTarget();
                this.disposed = true;
                this.graphicsDevice.unregisterRenderTarget(this);
            }
        }
    }
}
import { requireInt32 } from "../math/numeric.js";
