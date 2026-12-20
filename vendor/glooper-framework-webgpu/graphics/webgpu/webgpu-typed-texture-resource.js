import { SurfaceFormat, TextureAlphaMode } from "@glooper/framework";
import { WebGpuTextureResource } from "./webgpu-texture-resource.js";
import { getWebGpuSurfaceFormat } from "./webgpu-surface-formats.js";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
class WebGpuTypedTextureStorage {
    graphics;
    width;
    height;
    mipMap;
    surfaceFormat;
    layers;
    texture;
    view;
    sampler;
    levelCount;
    format;
    bytesPerPixel;
    constructor(graphics, width, height, mipMap, surfaceFormat, layers) {
        this.graphics = graphics;
        this.width = width;
        this.height = height;
        this.mipMap = mipMap;
        this.surfaceFormat = surfaceFormat;
        this.layers = layers;
        const info = getWebGpuSurfaceFormat(surfaceFormat);
        const maximum = graphics.device.limits.maxTextureDimension2D;
        if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width > maximum || height > maximum)
            throw new RangeError("Invalid typed texture dimensions.");
        this.levelCount = mipMap ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
        this.format = info.format;
        this.bytesPerPixel = info.bytesPerPixel;
        this.texture = graphics.device.createTexture({ label: "GLooper typed texture", size: { width, height, depthOrArrayLayers: layers },
            mipLevelCount: this.levelCount, format: info.format, usage: CONFIG.textureUsageBinding | CONFIG.textureUsageCopySource |
                CONFIG.textureUsageCopyDestination | CONFIG.textureUsageRenderAttachment });
        this.view = this.texture.createView({ dimension: layers === 6 ? "cube" : "2d" });
        const filter = info.float32 && !graphics.capabilities.supportsFloat32Filtering ? "nearest" : "linear";
        this.sampler = graphics.device.createSampler({ minFilter: filter, magFilter: filter, mipmapFilter: filter,
            addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge", addressModeW: "clamp-to-edge" });
    }
    setData(layer, level, data) {
        if (!Number.isInteger(layer) || layer < 0 || layer >= this.layers || !Number.isInteger(level) || level < 0 || level >= this.levelCount)
            throw new RangeError("Invalid texture subresource.");
        const info = getWebGpuSurfaceFormat(this.surfaceFormat);
        const correctType = info.float32 ? data instanceof Float32Array :
            this.surfaceFormat === SurfaceFormat.halfVector2 || this.surfaceFormat === SurfaceFormat.halfVector4 ? data instanceof Uint16Array : data instanceof Uint8Array;
        const width = Math.max(1, Math.floor(this.width / 2 ** level)), height = Math.max(1, Math.floor(this.height / 2 ** level));
        if (!correctType || data.byteLength !== width * height * this.bytesPerPixel)
            throw new RangeError("Texture upload type/size does not match the subresource.");
        this.graphics.uploadTextureData(this.texture, layer, level, width, height, this.bytesPerPixel, data);
    }
    generateMipmaps() { this.graphics.generateTextureMipmaps(this.texture, this.format, this.levelCount, this.layers); }
}
export class WebGpuTextureDataResource extends WebGpuTextureResource {
    storage;
    levelCount;
    released = false;
    constructor(storage) {
        super(storage.graphics, storage.texture, storage.view, storage.sampler, storage.width, storage.height, TextureAlphaMode.unknown, storage.format, true);
        this.storage = storage;
        this.levelCount = storage.levelCount;
    }
    static create(graphics, width, height, mipMap, format) {
        return new WebGpuTextureDataResource(new WebGpuTypedTextureStorage(graphics, width, height, mipMap, format, 1));
    }
    setData(level, data) { this.requireLive(); this.storage.setData(0, level, data); }
    generateMipmaps() { this.requireLive(); this.storage.generateMipmaps(); }
    dispose() { if (this.released)
        return; super.dispose(); this.released = true; }
    requireLive() { if (this.released)
        throw new Error("Typed texture is disposed."); }
}
export class WebGpuTextureCubeResource extends WebGpuTextureResource {
    storage;
    levelCount;
    size;
    released = false;
    constructor(storage) {
        super(storage.graphics, storage.texture, storage.view, storage.sampler, storage.width, storage.height, TextureAlphaMode.unknown, storage.format, true, false, "cube");
        this.storage = storage;
        this.levelCount = storage.levelCount;
        this.size = storage.width;
    }
    static create(graphics, size, mipMap, format) {
        return new WebGpuTextureCubeResource(new WebGpuTypedTextureStorage(graphics, size, size, mipMap, format, 6));
    }
    setData(face, level, data) { this.requireLive(); this.storage.setData(face, level, data); }
    generateMipmaps() { this.requireLive(); this.storage.generateMipmaps(); }
    dispose() { if (this.released)
        return; super.dispose(); this.released = true; }
    requireLive() { if (this.released)
        throw new Error("Cube texture is disposed."); }
}
