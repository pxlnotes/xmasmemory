import { Effect, Matrix, Vector2, Vector3 } from "@glooper/framework";
import { PbrMaterial } from "../scene/pbr-material.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
import { CAMERA_CONFIG } from "../camera-config.js";
import { RenderPrograms } from "./render-programs.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { EnvironmentPass } from "./environment-pass.js";
import { ShadowPass } from "./shadow-pass.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { SHADER_CONFIG as S } from "./shader-config.js";
import { FORWARD_CONFIG as C } from "./forward-config.js";
export class ForwardPbrEffect extends Effect {
    programs;
    lights;
    shadows;
    environment;
    extended = true;
    normalEnabled = true;
    waterBand = false;
    emissionScale = 1;
    bloomEnabled = true;
    material;
    portalClip = new InteriorPortalClip();
    active;
    pair = new Vector2(0, 0);
    constructor(programs, lights, shadows, environment) {
        super();
        this.programs = programs;
        this.lights = lights;
        this.shadows = shadows;
        this.environment = environment;
        for (let i = 0; i < programs.forward.length; i += 1) {
            const shader = programs.forward[i];
            shader.use();
            for (let slot = 0; slot < C.materialSamplers.length; slot += 1)
                shader.setInt(C.materialSamplers[slot], slot);
            shader.setInt(C.sceneColor, C.sceneSlot);
            shader.setInt(C.sceneDepth, C.depthSlot);
            shader.setInt(C.emissiveMap, C.emissiveSlot);
            shader.setFloat(S.farPlane, CAMERA_CONFIG.farPlane);
            shader.setFloat(S.normalY, INTERIOR_CONFIG.normalY);
            shader.setFloat(C.refraction, C.refractionScale);
        }
    }
    begin(view, projection, size) {
        const shader = this.programs.forward[(this.extended ? 1 : 0) + (this.bloomEnabled ? 2 : 0)];
        this.active = shader;
        shader.use();
        const camera = Matrix.invert(view);
        this.lights.apply(shader, new Vector3(camera.m41, camera.m42, camera.m43), this.environment.capturing);
        this.shadows.bind(shader);
        this.environment.bind(shader);
        this.portalClip.apply(shader);
        shader.setMatrix(S.view, view);
        shader.setMatrix(S.projection, projection);
        shader.setVector2(C.viewportSize, size);
        shader.setInt(S.normalEnabled, this.normalEnabled ? 1 : 0);
        shader.setInt(C.waterBandEnabled, this.waterBand ? 1 : 0);
    }
    apply() {
        const shader = this.active, m = this.material;
        if (shader === undefined || m === undefined)
            throw new Error("Forward effect needs Begin and a material.");
        shader.setMatrix(S.world, this.world);
        m.albedo.bind(0);
        m.normal.bind(1);
        m.metallic.bind(3);
        m.mask.bind(4);
        (this.extended ? (m.mapping.orm ?? m.roughness) : m.roughness).bind(2);
        m.bindMapping(shader);
        shader.setFloat(C.cloudReceiver, m.mapping.cloudReceiverStrength);
        this.pair.x = m.metallicFactor;
        this.pair.y = m.roughnessFactor;
        shader.setVector2(S.materialFactors, this.pair);
        shader.setVector3(C.tint, m.tint);
        shader.setFloat(C.opacity, m.opacity);
        shader.setFloat(C.reflection, m.reflectionStrength);
        m.emissive.bind(C.emissiveSlot);
        shader.setVector3(S.emissiveColor, m.emissiveColor);
        shader.setFloat(S.emissiveIntensity, m.emissiveIntensity * this.emissionScale);
        if (this.bloomEnabled) {
            shader.setVector3(S.glowColor, m.glowColor);
            shader.setFloat(S.glowIntensity, m.glowIntensity * this.emissionScale);
            shader.setInt(S.glowUsesEmissionMap, m.glowUsesEmissionMap ? 1 : 0);
        }
        this.pair.x = m.receiveSSR ? m.ssrWeight : 0;
        this.pair.y = m.receiveDirectionalShadow ? 1 : 0;
        shader.setVector2(S.surfaceControls, this.pair);
        this.pair.x = m.environmentDiffuseStrength;
        this.pair.y = m.environmentSpecularStrength;
        shader.setVector2(S.environmentStrength, this.pair);
    }
}
