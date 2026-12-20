import { SurfaceFormat } from "./surface-format.js";
import { SurfaceFormatUsage } from "./surface-format-usage.js";
import { CubeMapFace } from "./cube-map-face.js";
import { textureLevelCount, validateSurfaceFormat, validateTextureSize, validateCubeFace, validateTextureData } from "./texture-data-validation.js";
export class TextureCube {
    graphicsDevice;
    size;
    surfaceFormat;
    disposed = false;
    resource;
    targetOwned;
    levelCount;
    constructor(graphicsDevice, size, mipMap, surfaceFormat, 
    /** @internal Borrowed resource supplied only by its RenderTargetCube owner. */
    borrowedResource) {
        this.graphicsDevice = graphicsDevice;
        this.size = size;
        this.surfaceFormat = surfaceFormat;
        TextureCube.validateCreation(graphicsDevice, size, surfaceFormat);
        this.targetOwned = borrowedResource !== undefined;
        if (!this.targetOwned && (!graphicsDevice.graphicsCapabilities.supportsTextureCube ||
            !graphicsDevice.supportsSurfaceFormat(surfaceFormat, SurfaceFormatUsage.texture))) {
            throw new Error("Cube textures are not supported for this format.");
        }
        const resource = borrowedResource ?? graphicsDevice.createTextureCubeResource(size, mipMap, surfaceFormat);
        try {
            if (resource.size !== size || resource.levelCount !== textureLevelCount(size, size, mipMap)) {
                throw new Error("Backend returned an incompatible cube resource.");
            }
            this.resource = resource;
            this.levelCount = resource.levelCount;
        }
        catch (error) {
            // A render target retains ownership and cleans up its own failed construction.
            if (!this.targetOwned)
                resource.dispose();
            throw error;
        }
    }
    /** @internal */
    static validateCreation(device, size, format) {
        device.validateResourceCreation();
        validateSurfaceFormat(format);
        validateTextureSize(size, size, device.graphicsCapabilities.maximumCubeMapSize);
        if (size > device.graphicsCapabilities.maximumCubeMapSize)
            throw new RangeError("Cube size exceeds the supported limit.");
    }
    setData(face, mipLevel, data) {
        this.throwIfDisposed();
        if (this.targetOwned)
            throw new Error("Target-owned cube textures cannot be uploaded.");
        validateCubeFace(face);
        validateTextureData(this.surfaceFormat, this.size, this.size, mipLevel, this.levelCount, data);
        this.resource.setData(face, mipLevel, data);
    }
    generateMipmaps() {
        this.throwIfDisposed();
        if (this.targetOwned)
            throw new Error("Target-owned cube mipmaps must be rendered explicitly.");
        if (this.levelCount > 1)
            this.resource.generateMipmaps();
    }
    bind(textureSlot = 0) {
        this.throwIfDisposed();
        this.validateSlot(textureSlot);
        this.resource.bind(textureSlot);
    }
    unbind(textureSlot = 0) {
        this.throwIfDisposed();
        this.validateSlot(textureSlot);
        this.resource.unbind(textureSlot);
    }
    dispose() {
        if (this.disposed)
            return;
        if (this.targetOwned)
            throw new Error("The render target owns this cube texture.");
        try {
            this.resource.dispose();
        }
        finally {
            this.disposed = true;
        }
    }
    validateSlot(slot) {
        if (!Number.isInteger(slot) || slot < 0 || slot >= this.graphicsDevice.graphicsCapabilities.maximumCombinedTextureSlots) {
            throw new RangeError("Invalid texture slot.");
        }
    }
    /** @internal */
    markDisposedFromRenderTarget() { this.disposed = true; }
    /** @internal */
    throwIfDisposed() {
        this.graphicsDevice.validateResourceAccess();
        if (this.disposed)
            throw new Error("TextureCube has been disposed.");
    }
}
