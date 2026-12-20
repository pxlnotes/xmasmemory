import { DepthFormat, SurfaceFormat } from "@glooper/framework";
import { WebGpuTextureCubeResource } from "./webgpu-typed-texture-resource.js";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
/** Owned color cube with separate face/mip attachment views and matching depth slices. */
export class WebGpuRenderTargetCubeResource {
    graphicsDevice;
    colorTextureResource;
    colors = [];
    depths = [];
    depthTextures = [];
    disposed = false;
    constructor(graphicsDevice, size, mipMap, format, depth) {
        this.graphicsDevice = graphicsDevice;
        this.colorTextureResource = WebGpuTextureCubeResource.create(graphicsDevice, size, mipMap, format);
        const color = this.colorTextureResource;
        try {
            for (let mip = 0; mip < color.levelCount; mip += 1) {
                const extent = Math.max(1, Math.floor(size / 2 ** mip));
                let depthTexture;
                if (depth !== DepthFormat.none) {
                    depthTexture = graphicsDevice.device.createTexture({ label: "GLooper cube depth", size: { width: extent, height: extent, depthOrArrayLayers: 6 },
                        format: CONFIG.copyableDepthFormat, usage: CONFIG.textureUsageRenderAttachment });
                    this.depthTextures.push(depthTexture);
                }
                for (let face = 0; face < 6; face += 1) {
                    const index = mip * 6 + face;
                    this.colors[index] = color.texture.createView({ dimension: "2d", baseMipLevel: mip, mipLevelCount: 1, baseArrayLayer: face, arrayLayerCount: 1 });
                    this.depths[index] = depthTexture?.createView({ dimension: "2d", baseArrayLayer: face, arrayLayerCount: 1 });
                }
            }
        }
        catch (error) {
            this.dispose();
            throw error;
        }
    }
    colorView(face, mip) { this.validate(face, mip); return this.colors[mip * 6 + face]; }
    depthView(face, mip) { this.validate(face, mip); return this.depths[mip * 6 + face]; }
    validate(face, mip) {
        if (this.disposed)
            throw new Error("Cube render target is disposed.");
        if (!Number.isInteger(face) || face < 0 || face >= 6 || !Number.isInteger(mip) || mip < 0 || mip >= this.colorTextureResource.levelCount)
            throw new RangeError("Invalid cube attachment.");
    }
    dispose() {
        if (this.disposed)
            return;
        this.colorTextureResource.dispose();
        for (let i = 0; i < this.depthTextures.length; i += 1)
            this.graphicsDevice.retireGpuResource(this.depthTextures[i]);
        this.depthTextures.length = 0;
        this.colors.length = 0;
        this.depths.length = 0;
        this.disposed = true;
    }
}
