import { BlendState, DepthStencilState, RasterizerState, SamplerState } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { FrameTargets } from "./frame-targets.js";
import { PostPrograms } from "./post-programs.js";
import { RenderPrograms } from "./render-programs.js";
import { SSR_CONFIG as C, SsrSettings } from "./ssr-config.js";
import { POST_CONFIG as P } from "./post-process-config.js";
import { SHADER_CONFIG as S } from "./shader-config.js";
import { LIGHTING_CONFIG } from "./lighting-config.js";
export class SsrPass {
    enabled = true;
    settingsValue = new SsrSettings();
    dirty = true;
    shader;
    copy;
    constructor(programs, post) { this.shader = post.get(C.asset); this.copy = programs.linearCopy; const s = this.shader; s.use(); s.setInt(P.source, 0); for (let i = 0; i < 3; i += 1)
        s.setInt(LIGHTING_CONFIG.gBufferSamplers[i], i + 1); s.setInt(P.depth, 4); s.setFloat(S.farPlane, CAMERA_CONFIG.farPlane); }
    get settings() { return this.settingsValue.clone(); }
    set settings(value) { value.validate(); this.settingsValue = value.clone(); this.dirty = true; }
    draw(device, targets, view, projection, quad) {
        if (!this.enabled)
            return;
        device.setRenderTarget(targets.scratch);
        device.depthStencilState = DepthStencilState.none;
        device.blendState = BlendState.opaque;
        device.rasterizerState = RasterizerState.cullNone;
        const shader = this.shader;
        shader.use();
        shader.setMatrix(S.view, view);
        shader.setMatrix(S.projection, projection);
        if (this.dirty) {
            const s = this.settingsValue;
            s.validate();
            shader.setVector4(C.parameters, s.ray);
            shader.setVector4(C.tuning, s.composite);
            shader.setInt(C.steps, s.steps);
            shader.setVector4(C.march, s.march);
            shader.setVector4(C.thickness, s.thickness);
            shader.setFloat(C.fresnelBias, s.fresnelBias);
            this.dirty = false;
        }
        try {
            targets.hdr.colorTexture.bind(0);
            targets.gBuffer.albedoTexture.bind(1);
            targets.gBuffer.final(1).colorTexture.bind(2);
            targets.gBuffer.get(2).colorTexture.bind(3);
            targets.gBuffer.get(4).colorTexture.bind(4);
            for (let i = 0; i < 5; i += 1)
                device.samplerStates.set(i, i === 0 ? SamplerState.linearClamp : SamplerState.pointClamp);
            quad.draw();
        }
        finally {
            for (let i = 0; i < 5; i += 1)
                device.unbindTexture(i);
        }
        device.setRenderTarget(targets.hdr);
        try {
            this.copy.use();
            this.copy.setInt(P.source, 0);
            targets.scratch.colorTexture.bind(0);
            quad.draw();
        }
        finally {
            device.unbindTexture(0);
        }
    }
}
