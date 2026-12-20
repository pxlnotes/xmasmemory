import { BlendState, BoundingFrustum, DepthStencilState, Matrix, RasterizerState, SamplerState } from "@glooper/framework";
import { MaterialSurface } from "../scene/pbr-material.js";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { GBuffer } from "./g-buffer.js";
import { GBufferEffect } from "./g-buffer-effect.js";
import { ShaderContent } from "./shader-content.js";
import { SceneSubmission } from "./scene-submission.js";
import { INSTANCING_CONFIG } from "./instancing-config.js";
import { SHORE_MATERIAL_CONFIG } from "./shore-material-config.js";
export class GBufferPass {
    effect;
    submission;
    drawCalls = 0;
    frustum = new BoundingFrustum(Matrix.identity);
    constructor(effect) {
        this.effect = effect;
    }
    static async create(source) { return new GBufferPass(await GBufferEffect.create(source)); }
    draw(device, target, scene, view, projection, hidden, pass = INSTANCING_CONFIG.main) {
        device.blendState = BlendState.opaque;
        device.depthStencilState = DepthStencilState.default;
        device.rasterizerState = RasterizerState.cullNone;
        target.bindAndClear();
        this.frustum.matrix = Matrix.multiply(view, projection);
        this.drawCalls = 0;
        for (let i = 0; i < 6; i += 1)
            device.samplerStates.set(i, SamplerState.linearWrap);
        device.samplerStates.set(SHORE_MATERIAL_CONFIG.wetSlot, SamplerState.linearClamp);
        device.samplerStates.set(SHORE_MATERIAL_CONFIG.foamSlot, SamplerState.linearWrap);
        try {
            const before = this.submission?.draws ?? 0;
            if (this.submission?.drawGeometry(this.effect, pass, this.frustum, view, projection, hidden)) {
                this.drawCalls = this.submission.draws - before;
                return;
            }
            for (let i = 0; i < scene.items.length; i += 1) {
                const item = scene.items[i], material = scene.materials[item.materialIndex];
                if (hidden?.[i] !== undefined && hidden[i] !== 0 || !scene.isVisible(item) || material.surface === MaterialSurface.transparent || !this.frustum.intersects(item.worldBounds))
                    continue;
                this.effect.begin(item.world, view, projection);
                this.effect.material = material;
                this.effect.emissionScale = scene.emissionScale(item);
                item.part.draw(this.effect);
                this.drawCalls += 1;
            }
        }
        finally {
            for (let i = 0; i < SHORE_MATERIAL_CONFIG.textureCount; i += 1)
                device.unbindTexture(i);
        }
    }
    dispose() { this.effect.dispose(); }
}
