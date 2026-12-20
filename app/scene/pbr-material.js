import { Vector2, Vector3, Vector4 } from "@glooper/framework";
import { MATERIAL_CONFIG as CONFIG } from "./material-config.js";
export var MaterialSurface;
(function (MaterialSurface) {
    MaterialSurface[MaterialSurface["opaque"] = 0] = "opaque";
    MaterialSurface[MaterialSurface["cutout"] = 1] = "cutout";
    MaterialSurface[MaterialSurface["transparent"] = 2] = "transparent";
})(MaterialSurface || (MaterialSurface = {}));
export class MaterialMapping {
    // Optional atlas rectangle in original OBJ UV space; zero size preserves existing sampling.
    atlasRectangle = new Vector4(0);
    atlasRepeat = Vector2.one;
    // Opt-in: MaskMap controls albedo tint, not opacity; existing materials remain unchanged.
    tintMaskEnabled = false;
    cloudReceiverStrength = 1;
    scale = Vector2.one;
    offset = Vector2.zero;
    normalStrength = 1;
    maskAlpha = false;
    maskAsOpacity = true;
    fade = 1;
    invertedFade = false;
    triplanar = false;
    sharpness = CONFIG.defaultTriplanarSharpness;
    worldScale = CONFIG.defaultMappingScale;
    secondaryScale = CONFIG.defaultMappingScale;
    antiTiling = 0;
    macroVariation = 0;
    macroScale = CONFIG.defaultMacroScale;
    orm;
    detailHeight;
    detailStrength = 0;
    detailScale = Vector2.one;
    detailOffset = Vector2.zero;
    clone() {
        const result = Object.assign(new MaterialMapping(), this);
        result.scale = this.scale.clone();
        result.offset = this.offset.clone();
        result.atlasRectangle = this.atlasRectangle.clone();
        result.atlasRepeat = this.atlasRepeat.clone();
        result.detailScale = this.detailScale.clone();
        result.detailOffset = this.detailOffset.clone();
        return result;
    }
    validate() {
        const a = this.atlasRectangle;
        unit(a.x);
        unit(a.y);
        unit(a.z);
        unit(a.w);
        unit(a.x + a.z);
        unit(a.y + a.w);
        if ((a.z === 0) !== (a.w === 0))
            throw new RangeError("Atlas width and height must both be zero or positive.");
        positive(this.atlasRepeat.x);
        positive(this.atlasRepeat.y);
        unit(this.cloudReceiverStrength);
        positive(this.scale.x);
        positive(this.scale.y);
        finite(this.offset.x);
        finite(this.offset.y);
        positive(this.sharpness);
        positive(this.worldScale);
        positive(this.secondaryScale);
        positive(this.macroScale);
        unit(this.fade);
        unit(this.antiTiling);
        unit(this.macroVariation);
        nonNegative(this.normalStrength);
        nonNegative(this.detailStrength);
        positive(this.detailScale.x);
        positive(this.detailScale.y);
        finite(this.detailOffset.x);
        finite(this.detailOffset.y);
    }
}
/** Textures are borrowed; mutable material settings are cloned for each live block. */
export class PbrMaterial {
    name;
    albedo;
    baseNormal;
    roughness;
    metallic;
    mask;
    emissive;
    surface;
    metallicFactor;
    roughnessFactor;
    bakedNormal;
    extendedRendering = true;
    version = 0;
    mappingValue = new MaterialMapping();
    reflectionStrengthValue = 1;
    emissiveColor = Vector3.one;
    emissiveIntensity = 0;
    glowColor = Vector3.one;
    glowIntensity = 0;
    glowUsesEmissionMap = false;
    receiveSSR = true;
    ssrWeight = 1;
    receiveDirectionalShadow = true;
    environmentDiffuseStrength = 1;
    environmentSpecularStrength = 1;
    tint = Vector3.one;
    opacity = 1;
    uv = new Vector4(0);
    mappingVector = new Vector4(0);
    variation = new Vector4(0);
    surfaceOptions = new Vector4(0);
    constructor(name, albedo, baseNormal, roughness, metallic, mask, emissive, surface, metallicFactor = 1, roughnessFactor = 1) {
        this.name = name;
        this.albedo = albedo;
        this.baseNormal = baseNormal;
        this.roughness = roughness;
        this.metallic = metallic;
        this.mask = mask;
        this.emissive = emissive;
        this.surface = surface;
        this.metallicFactor = metallicFactor;
        this.roughnessFactor = roughnessFactor;
    }
    get normal() { return this.extendedRendering ? (this.bakedNormal ?? this.baseNormal) : this.baseNormal; }
    get mapping() { return this.mappingValue; }
    set mapping(value) { value.validate(); if (value === this.mappingValue)
        return; this.mappingValue = value; this.version += 1; }
    get reflectionStrength() { return this.reflectionStrengthValue; }
    set reflectionStrength(value) {
        finite(value);
        if (value < 0 || value > CONFIG.maximumReflectionStrength)
            throw new RangeError("Invalid material reflection strength.");
        if (value === this.reflectionStrengthValue)
            return;
        this.reflectionStrengthValue = value;
        this.version += 1;
    }
    bindMapping(shader) {
        const m = this.mappingValue;
        set(this.uv, m.scale.x, m.scale.y, m.offset.x, m.offset.y);
        set(this.mappingVector, this.bakedNormal === undefined ? m.normalStrength : 1, m.sharpness, m.worldScale, m.secondaryScale);
        set(this.variation, m.antiTiling, m.macroVariation, m.macroScale, m.maskAsOpacity ? 1 : 0);
        set(this.surfaceOptions, m.maskAlpha ? 1 : 0, m.fade, m.invertedFade ? 1 : 0, m.orm === undefined ? 0 : 1);
        shader.setVector4(CONFIG.uvTransform, this.uv);
        shader.setVector4(CONFIG.mapping, this.mappingVector);
        shader.setVector4(CONFIG.variation, this.variation);
        shader.setVector4(CONFIG.surfaceOptions, this.surfaceOptions);
        shader.setInt(CONFIG.mappingMode, m.triplanar ? 1 : 0);
        shader.setVector4(CONFIG.atlasRectangle, m.atlasRectangle);
        shader.setVector2(CONFIG.atlasRepeat, m.atlasRepeat);
        shader.setInt(CONFIG.tintMaskEnabled, m.tintMaskEnabled ? 1 : 0);
    }
    clone() {
        const copy = new PbrMaterial(this.name, this.albedo, this.baseNormal, this.roughness, this.metallic, this.mask, this.emissive, this.surface, this.metallicFactor, this.roughnessFactor);
        copy.mappingValue = this.mappingValue.clone();
        copy.bakedNormal = this.bakedNormal;
        copy.extendedRendering = this.extendedRendering;
        copy.emissiveColor = this.emissiveColor.clone();
        copy.emissiveIntensity = this.emissiveIntensity;
        copy.glowColor = this.glowColor.clone();
        copy.glowIntensity = this.glowIntensity;
        copy.glowUsesEmissionMap = this.glowUsesEmissionMap;
        copy.receiveSSR = this.receiveSSR;
        copy.ssrWeight = this.ssrWeight;
        copy.receiveDirectionalShadow = this.receiveDirectionalShadow;
        copy.environmentDiffuseStrength = this.environmentDiffuseStrength;
        copy.environmentSpecularStrength = this.environmentSpecularStrength;
        copy.tint = this.tint.clone();
        copy.opacity = this.opacity;
        copy.reflectionStrengthValue = this.reflectionStrengthValue;
        copy.version = this.version;
        return copy;
    }
    validate() {
        const values = [this.emissiveIntensity, this.glowIntensity, this.environmentDiffuseStrength, this.environmentSpecularStrength,
            this.emissiveColor.x, this.emissiveColor.y, this.emissiveColor.z, this.glowColor.x, this.glowColor.y, this.glowColor.z,
            this.emissiveColor.x * this.emissiveIntensity, this.emissiveColor.y * this.emissiveIntensity, this.emissiveColor.z * this.emissiveIntensity,
            this.glowColor.x * this.glowIntensity, this.glowColor.y * this.glowIntensity, this.glowColor.z * this.glowIntensity];
        for (let i = 0; i < values.length; i += 1) {
            nonNegative(values[i]);
            if (values[i] > CONFIG.maximumHdrValue)
                throw new RangeError("Material exceeds HDR range.");
        }
        unit(this.ssrWeight);
        this.mappingValue.validate();
    }
}
function finite(value) { if (!Number.isFinite(value))
    throw new RangeError("Material value must be finite."); }
function nonNegative(value) { finite(value); if (value < 0)
    throw new RangeError("Material value must be non-negative."); }
function positive(value) { finite(value); if (value <= 0)
    throw new RangeError("Material value must be positive."); }
function unit(value) { finite(value); if (value < 0 || value > 1)
    throw new RangeError("Material value must be in [0,1]."); }
function set(v, x, y, z, w) { v.x = x; v.y = y; v.z = z; v.w = w; }
