import { DepthFormat, SurfaceFormat, } from "@glooper/framework";
import { WebGpuTextureResource } from "./webgpu-texture-resource.js";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
import { getWebGpuSurfaceFormat } from "./webgpu-surface-formats.js";
export class WebGpuRenderTargetResource {
    graphicsDevice;
    width;
    height;
    colorTexture;
    colorView;
    depthTexture;
    depthView;
    colorTextureResource;
    depthTextureResourceValue;
    colorFormat;
    depthGpuFormat;
    disposed = false;
    constructor(graphicsDevice, width, height, surfaceFormat, depthFormat, depthTextureEnabled) {
        this.graphicsDevice = graphicsDevice;
        this.width = width;
        this.height = height;
        if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
            throw new RangeError("Render target dimensions must be positive integers.");
        }
        const maximum = graphicsDevice.capabilities.maximumTextureDimension2D;
        if (width > maximum || height > maximum) {
            throw new RangeError("Render target dimensions exceed the WebGPU device limit.");
        }
        if (depthTextureEnabled && depthFormat !== DepthFormat.depth24) {
            throw new Error("A sampleable WebGPU depth texture requires DepthFormat.depth24.");
        }
        this.colorFormat = getWebGpuSurfaceFormat(surfaceFormat).format;
        this.depthGpuFormat = graphicsDevice.copyableDepthTargets ? CONFIG.copyableDepthFormat : CONFIG.depthStencilFormat;
        this.colorTexture = graphicsDevice.device.createTexture({ label: "GLooper render target color",
            size: { width, height, depthOrArrayLayers: 1 }, format: this.colorFormat,
            usage: CONFIG.textureUsageRenderAttachment | CONFIG.textureUsageBinding |
                CONFIG.textureUsageCopySource | CONFIG.textureUsageCopyDestination });
        this.colorView = this.colorTexture.createView();
        this.colorTextureResource = WebGpuTextureResource.wrap(graphicsDevice, this.colorTexture, width, height, this.colorFormat, false);
        if (depthFormat === DepthFormat.depth24) {
            this.depthTexture = graphicsDevice.device.createTexture({ label: "GLooper render target depth",
                size: { width, height, depthOrArrayLayers: 1 }, format: this.depthGpuFormat,
                usage: CONFIG.textureUsageRenderAttachment |
                    (depthTextureEnabled ? CONFIG.textureUsageBinding : 0) |
                    (graphicsDevice.copyableDepthTargets ? CONFIG.textureUsageCopySource | CONFIG.textureUsageCopyDestination : 0) });
            this.depthView = this.depthTexture.createView();
            this.depthTextureResourceValue = WebGpuTextureResource.wrap(graphicsDevice, this.depthTexture, width, height, this.depthGpuFormat, true);
        }
    }
    get device() { return this.graphicsDevice; }
    get depthTextureResource() {
        if (this.depthTextureResourceValue === undefined)
            throw new Error("The WebGPU render target has no sampleable depth texture.");
        return this.depthTextureResourceValue;
    }
    async readColorPixelsAsync() {
        this.throwIfDisposed();
        if (this.colorFormat !== "rgba8unorm")
            throw new Error("Readback supports color targets only.");
        const bytesPerPixel = 4, unaligned = this.width * bytesPerPixel;
        const bytesPerRow = Math.ceil(unaligned / 256) * 256;
        const bufferSize = bytesPerRow * this.height;
        if (!Number.isSafeInteger(bufferSize) ||
            bufferSize > this.graphicsDevice.capabilities.maximumBufferSize) {
            throw new RangeError("Render target readback exceeds the WebGPU device limit.");
        }
        const buffer = this.graphicsDevice.device.createBuffer({ label: "GLooper render target readback",
            size: bufferSize,
            usage: CONFIG.bufferUsageCopyDestination | CONFIG.bufferUsageMapRead });
        let mapped = false;
        try {
            const encoder = this.graphicsDevice.device.createCommandEncoder({
                label: "GLooper render target readback encoder",
            });
            encoder.copyTextureToBuffer({ texture: this.colorTexture }, { buffer, bytesPerRow, rowsPerImage: this.height }, { width: this.width, height: this.height, depthOrArrayLayers: 1 });
            this.graphicsDevice.device.queue.submit([encoder.finish()]);
            await buffer.mapAsync(CONFIG.mapModeRead);
            mapped = true;
            const source = new Uint8Array(buffer.getMappedRange());
            const result = new Uint8Array(unaligned * this.height);
            for (let row = 0; row < this.height; row += 1) {
                result.set(source.subarray(row * bytesPerRow, row * bytesPerRow + unaligned), row * unaligned);
            }
            return result;
        }
        finally {
            if (mapped)
                buffer.unmap();
            buffer.destroy();
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.colorTextureResource.dispose();
        this.depthTextureResourceValue?.dispose();
        if (this.depthTexture !== undefined)
            this.graphicsDevice.retireGpuResource(this.depthTexture);
        this.graphicsDevice.retireGpuResource(this.colorTexture);
        this.disposed = true;
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU render target is disposed."); }
}
