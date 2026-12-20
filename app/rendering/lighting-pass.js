import { BlendState, DepthStencilState, Matrix, RasterizerState, SamplerState, Vector3 } from "@glooper/framework";
import { RenderPrograms } from "./render-programs.js";
import { ShadowPass } from "./shadow-pass.js";
import { EnvironmentPass } from "./environment-pass.js";
import { SsaoPass } from "./ssao-pass.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { FrameTargets } from "./frame-targets.js";
import { LIGHTING_CONFIG as C } from "./lighting-config.js";
import { ENVIRONMENT_CONFIG } from "./environment-config.js";
import { SHADER_CONFIG } from "./shader-config.js";
export class LightingPass {
    programs;
    shadows;
    environment;
    ssao;
    lights;
    menuPreview = false;
    extended = true;
    constructor(programs, shadows, environment, ssao, lights) {
        this.programs = programs;
        this.shadows = shadows;
        this.environment = environment;
        this.ssao = ssao;
        this.lights = lights;
        for (let variant = 0; variant < programs.lighting.length; variant += 1) {
            const shader = programs.lighting[variant];
            shader.use();
            for (let i = 0; i < C.gBufferSamplers.length; i += 1)
                shader.setInt(C.gBufferSamplers[i], i);
        }
        programs.present.use();
        programs.present.setInt(ENVIRONMENT_CONFIG.source, 0);
    }
    draw(device, targets, quad, view) {
        device.setRenderTarget(targets.hdr);
        device.depthStencilState = DepthStencilState.none;
        device.blendState = BlendState.opaque;
        device.rasterizerState = RasterizerState.cullNone;
        const camera = Matrix.invert(view), shader = this.programs.lighting[this.extended ? 1 : 0];
        shader.use();
        try {
            this.lights.apply(shader, new Vector3(camera.m41, camera.m42, camera.m43), this.environment.capturing);
            this.shadows.bind(shader);
            this.environment.bind(shader);
            this.ssao.bind(shader, this.environment.capturing);
            for (let i = 0; i < C.gBufferSamplers.length; i += 1) {
                device.samplerStates.set(i, SamplerState.pointClamp);
                (i === 0 ? targets.gBuffer.albedoTexture : targets.gBuffer.final(i).colorTexture).bind(i);
            }
            quad.draw();
        }
        finally {
            for (let i = 0; i < ENVIRONMENT_CONFIG.requiredTextureSlots; i += 1)
                device.unbindTexture(i);
        }
    }
    present(device, source, quad) {
        device.setRenderTarget(undefined);
        device.depthStencilState = DepthStencilState.none;
        device.blendState = BlendState.opaque;
        device.rasterizerState = RasterizerState.cullNone;
        device.samplerStates.set(0, SamplerState.linearClamp);
        const shader = this.programs.present;
        try {
            shader.use();
            shader.setInt(SHADER_CONFIG.menuPreview, this.menuPreview ? 1 : 0);
            source.colorTexture.bind(0);
            quad.draw();
        }
        finally {
            device.unbindTexture(0);
        }
    }
}
