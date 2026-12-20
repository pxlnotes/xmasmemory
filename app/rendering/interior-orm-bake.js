import { BlendState, DepthStencilState, RasterizerState, SamplerState, RenderTarget2D, SurfaceFormat, FullScreenQuadRenderer } from "@glooper/framework";
import { ShaderContent } from "./shader-content.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
/** Derived immutable material textures are baked once and borrowed by all live blocks. */
export class InteriorOrmBake {
    graphics;
    shader;
    quad;
    targets = [];
    constructor(graphics, shader, quad) {
        this.graphics = graphics;
        this.shader = shader;
        this.quad = quad;
    }
    static async create(graphics, sources) {
        const shader = await sources.create(CONFIG.packOrm, true, false, true);
        try {
            return new InteriorOrmBake(graphics, shader, new FullScreenQuadRenderer(graphics));
        }
        catch (error) {
            shader.dispose();
            throw error;
        }
    }
    /** Called inside an owned frame after async source loading has completed. No await while targets are bound. */
    bake(assets) {
        if (this.targets.length !== 0)
            throw new Error("Interior ORM has already been baked.");
        const device = this.graphics, viewport = device.viewport.clone(), blend = device.blendState, depth = device.depthStencilState, raster = device.rasterizerState;
        const previous = new Array(device.graphicsCapabilities.maximumRenderTargets), count = device.getRenderTargets(previous);
        const samplers = [device.samplerStates.get(0), device.samplerStates.get(1), device.samplerStates.get(2)];
        try {
            device.blendState = BlendState.opaque;
            device.depthStencilState = DepthStencilState.none;
            device.rasterizerState = RasterizerState.cullNone;
            for (let slot = 0; slot < 3; slot += 1)
                device.samplerStates.set(slot, SamplerState.linearWrap);
            for (let i = 0; i < assets.ormSources.length; i += 1) {
                const source = assets.ormSources[i];
                const precise = source.metallic.surfaceFormat === SurfaceFormat.vector4 || source.smoothness.surfaceFormat === SurfaceFormat.vector4 || source.ao.surfaceFormat === SurfaceFormat.vector4;
                const target = new RenderTarget2D(device, Math.max(source.metallicSize, source.aoSize, source.metallic.width, source.smoothness.width, source.ao.width), Math.max(source.metallicSize, source.aoSize, source.metallic.height, source.smoothness.height, source.ao.height), precise ? SurfaceFormat.vector4 : SurfaceFormat.color);
                this.targets.push(target);
                device.setRenderTarget(target);
                this.shader.use();
                this.shader.setInt(CONFIG.packed, source.packed ? 1 : 0);
                this.shader.setVector4(CONFIG.factors, source.factors);
                source.metallic.bind(0);
                source.smoothness.bind(1);
                source.ao.bind(2);
                this.quad.draw();
                const mapping = assets.materials[i].mapping.clone();
                mapping.orm = target.colorTexture;
                assets.materials[i].mapping = mapping;
            }
        }
        catch (error) {
            device.setRenderTarget(undefined);
            this.disposeTargets();
            throw error;
        }
        finally {
            for (let slot = 0; slot < 3; slot += 1) {
                device.unbindTexture(slot);
                device.samplerStates.set(slot, samplers[slot]);
            }
            const bindings = [];
            for (let i = 0; i < count; i += 1)
                bindings.push(previous[i]);
            device.setRenderTargets(bindings);
            device.viewport = viewport;
            device.blendState = blend;
            device.depthStencilState = depth;
            device.rasterizerState = raster;
        }
    }
    dispose() { this.disposeTargets(); this.quad.dispose(); this.shader.dispose(); }
    disposeTargets() { for (let i = this.targets.length - 1; i >= 0; i -= 1)
        this.targets[i].dispose(); this.targets.length = 0; }
}
