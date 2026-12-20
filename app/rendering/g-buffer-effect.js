import { Effect, Vector2 } from "@glooper/framework";
import { PbrMaterial, MaterialSurface } from "../scene/pbr-material.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
import { CAMERA_CONFIG } from "../camera-config.js";
import { ShaderContent } from "./shader-content.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { bindShoreMaterial } from "./shore-material.js";
export class GBufferEffect extends Effect {
    extended = true;
    instanced = false;
    normalEnabled = true;
    emissionScale = 1;
    material;
    portalClip = new InteriorPortalClip();
    wetShore;
    variants = [];
    active;
    factors = Vector2.zero;
    surface = Vector2.zero;
    environment = Vector2.zero;
    constructor() { super(); }
    static async create(source) {
        const result = new GBufferEffect();
        try {
            for (let i = 0; i < 4; i += 1) {
                const shader = await source.create(CONFIG.gBuffer, (i & 1) !== 0, i >= 2);
                result.variants.push(shader);
                shader.setFloat(CONFIG.farPlane, CAMERA_CONFIG.farPlane);
                shader.setFloat(CONFIG.normalY, INTERIOR_CONFIG.normalY);
            }
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    begin(world, view, projection) {
        const shader = this.variants[(this.extended ? 1 : 0) + (this.instanced ? 2 : 0)];
        this.active = shader;
        shader.use();
        if (!this.instanced)
            shader.setMatrix(CONFIG.world, world);
        shader.setMatrix(CONFIG.view, view);
        shader.setMatrix(CONFIG.projection, projection);
        shader.setInt(CONFIG.normalEnabled, this.normalEnabled ? 1 : 0);
        this.portalClip.apply(shader);
    }
    apply() {
        const m = this.material, s = this.active;
        if (m === undefined || s === undefined)
            throw new Error("G-buffer effect needs Begin and a material.");
        m.albedo.bind(0);
        m.normal.bind(1);
        (this.extended ? (m.mapping.orm ?? m.roughness) : m.roughness).bind(2);
        m.metallic.bind(3);
        m.mask.bind(4);
        m.emissive.bind(5);
        m.bindMapping(s);
        bindShoreMaterial(s, m, this.wetShore);
        this.factors.x = m.metallicFactor;
        this.factors.y = m.roughnessFactor;
        s.setVector2(CONFIG.materialFactors, this.factors);
        s.setFloat(CONFIG.alphaCutoff, m.surface === MaterialSurface.cutout ? INTERIOR_CONFIG.alphaCutoff : 0);
        s.setVector3(CONFIG.materialTint, m.tint);
        s.setVector3(CONFIG.emissiveColor, m.emissiveColor);
        s.setFloat(CONFIG.emissiveIntensity, m.emissiveIntensity * this.emissionScale);
        s.setVector3(CONFIG.glowColor, m.glowColor);
        s.setFloat(CONFIG.glowIntensity, m.glowIntensity * this.emissionScale);
        s.setInt(CONFIG.glowUsesEmissionMap, m.glowUsesEmissionMap ? 1 : 0);
        this.surface.x = m.receiveSSR ? m.ssrWeight : 0;
        this.surface.y = m.receiveDirectionalShadow ? 1 : 0;
        this.environment.x = m.environmentDiffuseStrength;
        this.environment.y = m.environmentSpecularStrength;
        s.setVector2(CONFIG.surfaceControls, this.surface);
        s.setVector2(CONFIG.environmentStrength, this.environment);
    }
    dispose() { for (let i = this.variants.length - 1; i >= 0; i -= 1)
        this.variants[i].dispose(); this.variants.length = 0; this.active = undefined; }
}
