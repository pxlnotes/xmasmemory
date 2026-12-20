import { Effect, Vector2 } from "@glooper/framework";
import { PbrMaterial, MaterialSurface } from "../scene/pbr-material.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
import { ShaderContent } from "./shader-content.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
export class ShadowCasterEffect extends Effect {
    extended = true;
    instanced = false;
    depthOnly = false;
    material;
    variants = [];
    active;
    factors = Vector2.one;
    constructor() { super(); }
    static async create(source) {
        const result = new ShadowCasterEffect();
        try {
            for (let i = 0; i < 4; i += 1)
                result.variants.push(await source.create(CONFIG.shadowCaster, (i & 1) !== 0, i >= 2));
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    begin(world, light) {
        const s = this.variants[(this.extended ? 1 : 0) + (this.instanced ? 2 : 0)];
        this.active = s;
        s.use();
        if (!this.instanced)
            s.setMatrix(CONFIG.world, world);
        s.setMatrix(CONFIG.lightViewProjection, light);
        s.setInt(CONFIG.depthOnly, this.depthOnly ? 1 : 0);
    }
    apply() {
        const s = this.active, m = this.material;
        if (s === undefined || m === undefined)
            throw new Error("Shadow effect needs Begin and a material.");
        m.mask.bind(0);
        s.setFloat(CONFIG.alphaCutoff, m.surface === MaterialSurface.cutout ? INTERIOR_CONFIG.alphaCutoff : 0);
        s.setVector2(CONFIG.materialFactors, this.factors);
        m.bindMapping(s);
    }
    dispose() { for (let i = this.variants.length - 1; i >= 0; i -= 1)
        this.variants[i].dispose(); this.variants.length = 0; this.active = undefined; }
}
