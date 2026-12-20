import { TextureAlphaMode, } from "@glooper/framework";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
export class WebGpuTextureResource {
    graphicsDevice;
    texture;
    view;
    sampler;
    width;
    height;
    alphaMode;
    format;
    ownsTexture;
    isDepth;
    viewDimension;
    disposed = false;
    constructor(graphicsDevice, texture, view, sampler, width, height, alphaMode, format, ownsTexture, isDepth = false, viewDimension = "2d") {
        this.graphicsDevice = graphicsDevice;
        this.texture = texture;
        this.view = view;
        this.sampler = sampler;
        this.width = width;
        this.height = height;
        this.alphaMode = alphaMode;
        this.format = format;
        this.ownsTexture = ownsTexture;
        this.isDepth = isDepth;
        this.viewDimension = viewDimension;
    }
    static createColor(graphicsDevice, width, height, rgbaPixels) {
        WebGpuTextureResource.validateDimensions(graphicsDevice, width, height);
        if (rgbaPixels === undefined || rgbaPixels === null)
            throw new TypeError("rgbaPixels cannot be null.");
        const expectedLength = width * height * 4;
        if (!Number.isSafeInteger(expectedLength) || rgbaPixels.byteLength !== expectedLength) {
            throw new RangeError("RGBA texture data length does not match its dimensions.");
        }
        const mipLevelCount = Math.floor(Math.log2(Math.max(width, height))) + 1;
        const texture = graphicsDevice.device.createTexture({ label: "GLooper color texture",
            size: { width, height, depthOrArrayLayers: 1 }, format: "rgba8unorm",
            mipLevelCount, usage: CONFIG.textureUsageBinding |
                CONFIG.textureUsageCopyDestination | CONFIG.textureUsageCopySource |
                CONFIG.textureUsageRenderAttachment });
        let levelPixels = rgbaPixels, levelWidth = width, levelHeight = height;
        for (let mipLevel = 0; mipLevel < mipLevelCount; mipLevel += 1) {
            graphicsDevice.device.queue.writeTexture({ texture, mipLevel }, levelPixels, { bytesPerRow: levelWidth * 4, rowsPerImage: levelHeight }, { width: levelWidth, height: levelHeight, depthOrArrayLayers: 1 });
            if (mipLevel + 1 < mipLevelCount) {
                levelPixels = WebGpuTextureResource.createNextMipLevel(levelPixels, levelWidth, levelHeight);
                levelWidth = Math.max(1, Math.floor(levelWidth / 2));
                levelHeight = Math.max(1, Math.floor(levelHeight / 2));
            }
        }
        return new WebGpuTextureResource(graphicsDevice, texture, texture.createView(), graphicsDevice.device.createSampler({ magFilter: "linear", minFilter: "linear",
            mipmapFilter: "linear",
            addressModeU: "repeat", addressModeV: "repeat" }), width, height, WebGpuTextureResource.classifyAlpha(rgbaPixels), "rgba8unorm", true);
    }
    static wrap(graphicsDevice, texture, width, height, format, isDepth) {
        if (texture === undefined || texture === null)
            throw new TypeError("texture cannot be null.");
        WebGpuTextureResource.validateDimensions(graphicsDevice, width, height);
        const view = texture.createView(isDepth ? { aspect: "depth-only" } : undefined);
        const filterable = !isDepth && ((format !== "rg32float" && format !== "r32float" && format !== "rgba32float") ||
            graphicsDevice.capabilities.supportsFloat32Filtering);
        return new WebGpuTextureResource(graphicsDevice, texture, view, graphicsDevice.device.createSampler({ magFilter: filterable ? "linear" : "nearest",
            minFilter: filterable ? "linear" : "nearest", addressModeU: "clamp-to-edge",
            addressModeV: "clamp-to-edge" }), width, height, TextureAlphaMode.unknown, format, false, isDepth);
    }
    bind(textureSlot) {
        this.throwIfDisposed();
        this.graphicsDevice.bindTexture(textureSlot, this);
    }
    unbind(textureSlot) {
        this.throwIfDisposed();
        this.graphicsDevice.unbindTextureResource(textureSlot, this);
    }
    dispose() {
        if (this.disposed)
            return;
        this.graphicsDevice.releaseTextureBindings(this);
        if (this.ownsTexture)
            this.graphicsDevice.retireGpuResource(this.texture);
        this.disposed = true;
    }
    static classifyAlpha(pixels) {
        let transparent = false;
        for (let index = 3; index < pixels.length; index += 4) {
            const alpha = pixels[index] ?? 255;
            if (alpha === 255)
                continue;
            if (alpha !== 0)
                return TextureAlphaMode.translucent;
            transparent = true;
        }
        return transparent ? TextureAlphaMode.binary : TextureAlphaMode.opaque;
    }
    static createNextMipLevel(source, sourceWidth, sourceHeight) {
        const width = Math.max(1, Math.floor(sourceWidth / 2));
        const height = Math.max(1, Math.floor(sourceHeight / 2));
        const result = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y += 1) {
            const sourceY0 = Math.floor(y * sourceHeight / height);
            const sourceY1 = Math.max(sourceY0, Math.floor((y + 1) * sourceHeight / height) - 1);
            for (let x = 0; x < width; x += 1) {
                const sourceX0 = Math.floor(x * sourceWidth / width);
                const sourceX1 = Math.max(sourceX0, Math.floor((x + 1) * sourceWidth / width) - 1);
                const destinationOffset = (y * width + x) * 4;
                for (let component = 0; component < 4; component += 1) {
                    let sum = 0, sampleCount = 0;
                    for (let sourceY = sourceY0; sourceY <= sourceY1; sourceY += 1) {
                        for (let sourceX = sourceX0; sourceX <= sourceX1; sourceX += 1) {
                            sum += source[(sourceY * sourceWidth + sourceX) * 4 + component] ?? 0;
                            sampleCount += 1;
                        }
                    }
                    result[destinationOffset + component] = Math.round(sum / sampleCount);
                }
            }
        }
        return result;
    }
    static validateDimensions(graphicsDevice, width, height) {
        if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
            throw new RangeError("Texture dimensions must be positive integers.");
        }
        const maximum = graphicsDevice.capabilities.maximumTextureDimension2D;
        if (width > maximum || height > maximum) {
            throw new RangeError("Texture dimensions exceed the WebGPU device limit.");
        }
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU texture is disposed."); }
}
