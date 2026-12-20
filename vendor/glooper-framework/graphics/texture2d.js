import { SurfaceFormat } from "./surface-format.js";
import { TextureAlphaMode } from "./texture-alpha-mode.js";
import { INT32_MAX, requireInt32 } from "../math/numeric.js";
import { SurfaceFormatUsage } from "./surface-format-usage.js";
import { textureLevelCount, validateSurfaceFormat, validateTextureData, validateTextureSize } from "./texture-data-validation.js";
export class Texture2D {
    graphicsDevice;
    disposed = false;
    renderTargetOwned = false;
    resource;
    width;
    height;
    sourcePath;
    surfaceFormat;
    alphaMode;
    get levelCount() {
        return this.resource.levelCount ?? 1;
    }
    constructor(graphicsDevice, pathOrWidth, height, pixelsOrMipMap, format = SurfaceFormat.color) {
        this.graphicsDevice = graphicsDevice;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        if (typeof pathOrWidth === "string") {
            if (pathOrWidth.trim().length === 0) {
                throw new Error("Texture path cannot be empty.");
            }
            this.sourcePath = pathOrWidth;
            this.surfaceFormat = SurfaceFormat.color;
            this.resource = graphicsDevice.createTextureResourceFromPath(pathOrWidth);
            const dimensions = this.resource;
            if (dimensions.width === undefined || dimensions.height === undefined) {
                this.resource.dispose();
                throw new Error("The backend did not provide texture dimensions.");
            }
            this.width = dimensions.width;
            this.height = dimensions.height;
        }
        else if (typeof pixelsOrMipMap === "boolean") {
            graphicsDevice.validateResourceCreation();
            if (height === undefined)
                throw new TypeError("height cannot be null.");
            validateTextureSize(pathOrWidth, height, graphicsDevice.graphicsCapabilities.maximumTexture2DSize);
            validateSurfaceFormat(format);
            if (!graphicsDevice.graphicsCapabilities.supportsTextureData ||
                !graphicsDevice.supportsSurfaceFormat(format, SurfaceFormatUsage.texture)) {
                throw new Error("Typed textures are not supported for this format.");
            }
            const resource = graphicsDevice.createTextureDataResource(pathOrWidth, height, pixelsOrMipMap, format);
            try {
                if (resource.width !== pathOrWidth || resource.height !== height ||
                    resource.levelCount !== textureLevelCount(pathOrWidth, height, pixelsOrMipMap)) {
                    throw new Error("Backend returned an incompatible typed texture resource.");
                }
                this.resource = resource;
                this.width = pathOrWidth;
                this.height = height;
                this.surfaceFormat = format;
                this.sourcePath = undefined;
            }
            catch (error) {
                resource.dispose();
                throw error;
            }
        }
        else {
            const rgbaPixels = pixelsOrMipMap;
            requireInt32(pathOrWidth, "width");
            if (height === undefined)
                throw new TypeError("height cannot be null.");
            requireInt32(height, "height");
            if (pathOrWidth <= 0 || height <= 0) {
                throw new RangeError("Texture dimensions must be positive.");
            }
            if (rgbaPixels === undefined || rgbaPixels === null) {
                throw new TypeError("rgbaPixels cannot be null.");
            }
            const expectedLength = pathOrWidth * height * 4;
            if (expectedLength > INT32_MAX) {
                throw new RangeError("Texture byte length exceeds Int32 range.");
            }
            if (rgbaPixels.byteLength !== expectedLength) {
                throw new Error(`Expected ${expectedLength} RGBA bytes.`);
            }
            this.width = pathOrWidth;
            this.height = height;
            this.surfaceFormat = SurfaceFormat.color;
            this.resource = graphicsDevice.createTextureResource(this.width, this.height, rgbaPixels);
        }
        const alphaMetadata = this.resource;
        this.alphaMode = alphaMetadata.alphaMode ?? TextureAlphaMode.unknown;
    }
    /** @internal */
    static createRenderTargetTexture(graphicsDevice, width, height, surfaceFormat, resource) {
        const result = Object.create(Texture2D.prototype);
        Object.assign(result, {
            graphicsDevice,
            width,
            height,
            sourcePath: undefined,
            surfaceFormat,
            alphaMode: TextureAlphaMode.unknown,
            resource,
            renderTargetOwned: true,
            disposed: false,
        });
        return result;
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
    setData(mipLevel, data) {
        this.throwIfDisposed();
        if (this.renderTargetOwned)
            throw new Error("Target-owned textures cannot be uploaded.");
        const resource = this.requireDataResource();
        validateTextureData(this.surfaceFormat, this.width, this.height, mipLevel, resource.levelCount, data);
        resource.setData(mipLevel, data);
    }
    generateMipmaps() {
        this.throwIfDisposed();
        if (this.renderTargetOwned)
            throw new Error("Target-owned mipmaps must be rendered explicitly.");
        const resource = this.requireDataResource();
        if (resource.levelCount > 1)
            resource.generateMipmaps();
    }
    requireDataResource() {
        const resource = this.resource;
        if (typeof resource.setData !== "function" || typeof resource.generateMipmaps !== "function" ||
            resource.levelCount === undefined)
            throw new Error("This texture does not support typed uploads or mip generation.");
        return resource;
    }
    dispose() {
        if (this.disposed)
            return;
        if (this.renderTargetOwned) {
            throw new Error("Render-target textures are owned by RenderTarget2D.");
        }
        this.resource.dispose();
        this.markDisposedFromRenderTarget();
    }
    /** @internal */
    markDisposedFromRenderTarget() {
        this.width = 0;
        this.height = 0;
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("Texture2D has been disposed.");
    }
}
