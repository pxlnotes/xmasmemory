import { BlendState, BoundingFrustum, DepthStencilState, Matrix, RasterizerState, RenderTargetBinding, SamplerState, Vector2, Vector3 } from "@glooper/framework";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { MaterialSurface } from "../scene/pbr-material.js";
import { FrameTargets } from "./frame-targets.js";
import { ForwardPbrEffect } from "./forward-pbr-effect.js";
import { RenderPrograms } from "./render-programs.js";
import { ShadowPass } from "./shadow-pass.js";
import { EnvironmentPass } from "./environment-pass.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { FORWARD_CONFIG as C } from "./forward-config.js";
import { ENVIRONMENT_CONFIG } from "./environment-config.js";
import { InteriorDust } from "./interior-dust.js";
/** Back-to-front mesh UV rendering, depth-read only; scene/refraction sources are never active attachments. */
export class ForwardTransparentPass {
    device;
    programs;
    enabled = true;
    effect;
    order = new Int32Array(0);
    depths = new Float32Array(0);
    frustum = new BoundingFrustum(Matrix.identity);
    size = new Vector2(0, 0);
    bloomTargets = [];
    boundTargets;
    boundEmissive;
    boundGlow;
    constructor(device, programs, shadows, environment, lights) {
        this.device = device;
        this.programs = programs;
        this.effect = new ForwardPbrEffect(programs, lights, shadows, environment);
    }
    set portalClip(value) { this.effect.portalClip = value; }
    drawWithParticles(targets, scene, view, projection, quad, particles, waterBand) {
        if (waterBand !== undefined)
            particles.beginWaterBand(waterBand);
        try {
            if (!particles.hasParticles) {
                this.draw(targets, scene, view, projection, quad, waterBand);
                return;
            }
            const count = this.enabled ? this.sort(scene, view, projection) : 0, d = this.device;
            this.unbind();
            d.setRenderTarget(undefined);
            d.copyDepth(targets.gBuffer.get(0), targets.hdr);
            this.effect.waterBand = waterBand !== undefined;
            this.size.x = targets.width;
            this.size.y = targets.height;
            for (let i = 0; i < count; i += 1) {
                particles.drawUntil(targets, this.depths[i]);
                this.unbind();
                d.setRenderTarget(targets.scratch);
                d.depthStencilState = DepthStencilState.none;
                d.blendState = BlendState.opaque;
                d.rasterizerState = RasterizerState.cullNone;
                d.samplerStates.set(0, SamplerState.linearClamp);
                const copy = this.programs.linearCopy;
                copy.use();
                copy.setInt(C.source, 0);
                targets.hdr.colorTexture.bind(0);
                quad.draw();
                d.unbindTexture(0);
                this.bindDestinations(targets);
                d.depthStencilState = DepthStencilState.depthRead;
                d.blendState = BlendState.nonPremultiplied;
                d.rasterizerState = RasterizerState.cullNone;
                for (let slot = 0; slot < C.materialSamplers.length; slot += 1)
                    d.samplerStates.set(slot, SamplerState.linearWrap);
                d.samplerStates.set(C.emissiveSlot, SamplerState.linearWrap);
                d.samplerStates.set(C.sceneSlot, SamplerState.linearClamp);
                d.samplerStates.set(C.depthSlot, SamplerState.pointClamp);
                targets.scratch.colorTexture.bind(C.sceneSlot);
                (waterBand ?? targets.gBuffer.get(4).colorTexture).bind(C.depthSlot);
                this.effect.begin(view, projection, this.size);
                const item = scene.items[this.order[i]];
                this.effect.world = item.world;
                this.effect.material = scene.materials[item.materialIndex];
                this.effect.emissionScale = scene.emissionScale(item);
                item.part.draw(this.effect);
                this.unbind();
            }
            particles.drawUntil(targets, Number.NEGATIVE_INFINITY);
        }
        finally {
            this.effect.waterBand = false;
            particles.endWaterBand();
            this.unbind();
        }
    }
    bindDestinations(targets) {
        if (!this.effect.bloomEnabled) {
            this.device.setRenderTarget(targets.hdr);
            return;
        }
        const emissive = targets.gBuffer.final(3), glow = targets.gBuffer.final(5);
        if (this.boundTargets !== targets || this.boundEmissive !== emissive || this.boundGlow !== glow) {
            this.bloomTargets.length = 0;
            this.bloomTargets.push(new RenderTargetBinding(targets.hdr), new RenderTargetBinding(emissive), new RenderTargetBinding(glow));
            this.boundTargets = targets;
            this.boundEmissive = emissive;
            this.boundGlow = glow;
        }
        this.device.setRenderTargets(this.bloomTargets);
    }
    draw(targets, scene, view, projection, quad, waterBand) {
        if (!this.enabled)
            return;
        const count = this.sort(scene, view, projection);
        if (count === 0)
            return;
        const d = this.device;
        this.unbind();
        d.setRenderTarget(targets.scratch);
        d.depthStencilState = DepthStencilState.none;
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        d.samplerStates.set(0, SamplerState.linearClamp);
        try {
            const copy = this.programs.linearCopy;
            copy.use();
            copy.setInt(C.source, 0);
            targets.hdr.colorTexture.bind(0);
            quad.draw();
            d.unbindTexture(0);
            d.setRenderTarget(undefined);
            d.copyDepth(targets.gBuffer.get(0), targets.hdr);
            this.unbind();
            if (this.effect.bloomEnabled) {
                const emissive = targets.gBuffer.final(3), glow = targets.gBuffer.final(5);
                if (this.boundTargets !== targets || this.boundEmissive !== emissive || this.boundGlow !== glow) {
                    this.bloomTargets.length = 0;
                    this.bloomTargets.push(new RenderTargetBinding(targets.hdr), new RenderTargetBinding(emissive), new RenderTargetBinding(glow));
                    this.boundTargets = targets;
                    this.boundEmissive = emissive;
                    this.boundGlow = glow;
                }
                d.setRenderTargets(this.bloomTargets);
            }
            else
                d.setRenderTarget(targets.hdr);
            d.depthStencilState = DepthStencilState.depthRead;
            d.blendState = BlendState.nonPremultiplied;
            d.rasterizerState = RasterizerState.cullNone;
            for (let i = 0; i < C.materialSamplers.length; i += 1)
                d.samplerStates.set(i, SamplerState.linearWrap);
            d.samplerStates.set(C.emissiveSlot, SamplerState.linearWrap);
            d.samplerStates.set(C.sceneSlot, SamplerState.linearClamp);
            d.samplerStates.set(C.depthSlot, SamplerState.pointClamp);
            targets.scratch.colorTexture.bind(C.sceneSlot);
            (waterBand ?? targets.gBuffer.get(4).colorTexture).bind(C.depthSlot);
            this.effect.waterBand = waterBand !== undefined;
            this.size.x = targets.width;
            this.size.y = targets.height;
            this.effect.begin(view, projection, this.size);
            for (let i = 0; i < count; i += 1) {
                const item = scene.items[this.order[i]];
                this.effect.material = scene.materials[item.materialIndex];
                this.effect.world = item.world;
                this.effect.emissionScale = scene.emissionScale(item);
                item.part.draw(this.effect);
            }
        }
        finally {
            this.effect.waterBand = false;
            this.unbind();
        }
    }
    sort(scene, view, projection) {
        if (this.order.length < scene.items.length) {
            this.order = new Int32Array(scene.items.length);
            this.depths = new Float32Array(scene.items.length);
        }
        let count = 0;
        this.frustum.matrix = Matrix.multiply(view, projection);
        for (let i = 0; i < scene.items.length; i += 1) {
            const item = scene.items[i];
            if (!scene.isVisible(item) || scene.materials[item.materialIndex].surface !== MaterialSurface.transparent || !this.frustum.intersects(item.worldBounds))
                continue;
            const depth = -Vector3.transform(item.worldBounds.center, view).z;
            let j = count++;
            while (j > 0 && this.depths[j - 1] < depth) {
                this.depths[j] = this.depths[j - 1];
                this.order[j] = this.order[j - 1];
                j -= 1;
            }
            this.depths[j] = depth;
            this.order[j] = i;
        }
        return count;
    }
    unbind() { for (let i = 0; i < ENVIRONMENT_CONFIG.requiredTextureSlots; i += 1)
        this.device.unbindTexture(i); }
    dispose() { this.bloomTargets.length = 0; this.boundTargets = undefined; this.boundEmissive = this.boundGlow = undefined; }
}
