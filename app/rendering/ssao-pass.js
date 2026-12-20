import { BlendState, DepthStencilState, RasterizerState, SamplerState, Texture2D, Vector2, Vector3 } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { FrameTargets } from "./frame-targets.js";
import { PostPrograms } from "./post-programs.js";
import { SSAO_CONFIG as C, SsaoSettings } from "./ssao-config.js";
/** Fixed-capacity hemisphere sampling and depth/normal-aware separable blur. Programs are borrowed. */
export class SsaoPass {
    device;
    enabled = true;
    settingsValue = new SsaoSettings();
    dirty = true;
    result;
    neutral;
    shader;
    blur;
    kernel = [];
    constructor(device, programs) {
        this.device = device;
        this.shader = programs.get(C.shader);
        this.blur = programs.get(C.blurShader);
        this.neutral = new Texture2D(device, 1, 1, C.neutral);
        try {
            this.shader.use();
            this.shader.setInt(C.position, 0);
            this.shader.setInt(C.normal, 1);
            this.blur.use();
            this.blur.setInt(C.source, 0);
            this.blur.setInt(C.depth, 1);
            this.blur.setInt(C.normal, 2);
            this.blur.setFloat(C.farPlane, CAMERA_CONFIG.farPlane);
        }
        catch (error) {
            this.neutral.dispose();
            throw error;
        }
    }
    get settings() { return this.settingsValue.clone(); }
    set settings(value) { value.validate(); this.settingsValue = value.clone(); this.dirty = true; }
    draw(targets, view, projection, quad) {
        this.result = undefined;
        if (!this.enabled)
            return;
        if (this.dirty) {
            const s = this.settingsValue;
            s.validate();
            let random = C.seed;
            const next = () => { random = (Math.imul(random, C.randomMultiplier) + C.randomIncrement) >>> 0; return random / C.randomDivisor; };
            this.kernel.length = 0;
            for (let i = 0; i < C.kernelSize; i += 1) {
                const sample = Vector3.normalize(new Vector3(next() * 2 - 1, next() * 2 - 1, next() + C.positiveHemisphere)), t = i / s.kernelSize;
                this.kernel.push(Vector3.multiply(sample, s.minimumScale + (1 - s.minimumScale) * t * t));
            }
            this.shader.use();
            this.shader.setVector3Array(C.kernel, this.kernel);
            this.shader.setVector4(C.settings, s.parameters);
            this.shader.setVector3(C.sampling, new Vector3(s.kernelSize, s.sampleScale, s.noiseScale));
            this.blur.use();
            this.blur.setInt(C.blurRadius, s.blurRadius);
            this.dirty = false;
        }
        const d = this.device;
        d.setRenderTarget(targets.ao);
        d.depthStencilState = DepthStencilState.none;
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        d.samplerStates.set(0, SamplerState.pointClamp);
        d.samplerStates.set(1, SamplerState.pointClamp);
        try {
            this.shader.use();
            this.shader.setMatrix(C.view, view);
            this.shader.setMatrix(C.projection, projection);
            targets.gBuffer.get(2).colorTexture.bind(0);
            targets.gBuffer.final(1).colorTexture.bind(1);
            quad.draw();
        }
        finally {
            d.unbindTexture(0);
            d.unbindTexture(1);
        }
        if (this.settingsValue.blurRadius > 0) {
            this.blurStep(targets, targets.ao, targets.aoScratch, new Vector2(1 / targets.width, 0), quad);
            this.blurStep(targets, targets.aoScratch, targets.ao, new Vector2(0, 1 / targets.height), quad);
        }
        this.result = targets.ao.colorTexture;
    }
    blurStep(targets, source, destination, step, quad) {
        const d = this.device;
        d.setRenderTarget(destination);
        for (let i = 0; i < 3; i += 1)
            d.samplerStates.set(i, SamplerState.pointClamp);
        try {
            this.blur.use();
            this.blur.setVector2(C.step, step);
            source.colorTexture.bind(0);
            targets.gBuffer.get(4).colorTexture.bind(1);
            targets.gBuffer.final(1).colorTexture.bind(2);
            quad.draw();
        }
        finally {
            for (let i = 0; i < 3; i += 1)
                d.unbindTexture(i);
        }
    }
    bind(shader, capture) { shader.setInt(C.occlusion, C.slot); this.device.samplerStates.set(C.slot, SamplerState.linearClamp); (this.enabled && !capture && this.result !== undefined ? this.result : this.neutral).bind(C.slot); }
    dispose() { this.result = undefined; this.neutral.dispose(); }
}
