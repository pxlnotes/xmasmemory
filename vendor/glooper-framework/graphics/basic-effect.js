import { MathHelper } from "../math/math-helper.js";
import { Vector3 } from "../math/vector3.js";
import { BASIC_EFFECT_CONFIG } from "./basic-effect-config.js";
import { Effect } from "./effect.js";
import { Shader } from "./shader.js";
export class BasicEffect extends Effect {
    shader;
    diffuseColorValue = Vector3.one;
    alphaValue = 1;
    textureEnabled = false;
    texture;
    vertexColorEnabled = false;
    lightingEnabled = true;
    lightDirectionValue = Vector3.normalize(new Vector3(-0.45, -1, -0.35));
    ambientLightColorValue = new Vector3(0.32);
    get diffuseColor() { return this.diffuseColorValue.clone(); }
    set diffuseColor(value) { this.diffuseColorValue = value.clone(); }
    get alpha() { return this.alphaValue; }
    set alpha(value) { this.alphaValue = Math.fround(value); }
    get lightDirection() { return this.lightDirectionValue.clone(); }
    set lightDirection(value) { this.lightDirectionValue = value.clone(); }
    get ambientLightColor() { return this.ambientLightColorValue.clone(); }
    set ambientLightColor(value) { this.ambientLightColorValue = value.clone(); }
    constructor(shader) {
        super();
        this.shader = shader;
    }
    static async createAsync(content) {
        if (content === undefined || content === null) {
            throw new TypeError("content cannot be null.");
        }
        return new BasicEffect(await content.load(Shader, BASIC_EFFECT_CONFIG.shaderAssetName));
    }
    apply() {
        const useTexture = this.textureEnabled && this.texture !== undefined;
        this.shader.use();
        this.shader.setMatrix(BASIC_EFFECT_CONFIG.worldUniform, this.world);
        this.shader.setMatrix(BASIC_EFFECT_CONFIG.viewUniform, this.view);
        this.shader.setMatrix(BASIC_EFFECT_CONFIG.projectionUniform, this.projection);
        this.shader.setVector3(BASIC_EFFECT_CONFIG.diffuseColorUniform, this.diffuseColor);
        this.shader.setFloat(BASIC_EFFECT_CONFIG.alphaUniform, MathHelper.clamp(this.alpha, 0, 1));
        this.shader.setInt(BASIC_EFFECT_CONFIG.textureEnabledUniform, useTexture ? 1 : 0);
        this.shader.setInt(BASIC_EFFECT_CONFIG.vertexColorEnabledUniform, this.vertexColorEnabled ? 1 : 0);
        this.shader.setInt(BASIC_EFFECT_CONFIG.lightingEnabledUniform, this.lightingEnabled ? 1 : 0);
        this.shader.setVector3(BASIC_EFFECT_CONFIG.lightDirectionUniform, this.lightDirection);
        this.shader.setVector3(BASIC_EFFECT_CONFIG.ambientLightColorUniform, this.ambientLightColor);
        this.shader.setInt(BASIC_EFFECT_CONFIG.textureSamplerUniform, BASIC_EFFECT_CONFIG.textureSlot);
        if (useTexture) {
            this.texture.bind(BASIC_EFFECT_CONFIG.textureSlot);
        }
        else {
            this.shader.graphicsDevice.unbindTexture(BASIC_EFFECT_CONFIG.textureSlot);
        }
    }
}
