import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
import { Color } from "./color.js";
import { SkinnedModelPart } from "./skinned-model-part.js";
import { INT32_MAX } from "../math/numeric.js";
export class SkinnedModelCustomTexture {
    propertyName;
    displayName;
    textureAssetName;
    /** @internal */
    constructor(propertyName, displayName, textureAssetName) {
        this.propertyName = propertyName;
        this.displayName = displayName;
        this.textureAssetName = textureAssetName;
    }
}
export class SkinnedModelMaterial {
    id;
    name;
    shaderName;
    renderMode;
    baseColor;
    metallic;
    roughness;
    normalStrength;
    emissiveColor;
    emissiveIntensity;
    glowIntensity;
    tiling;
    offset;
    alphaCutoff;
    isDoubleSided;
    albedoTextureAssetName;
    normalTextureAssetName;
    metallicTextureAssetName;
    roughnessTextureAssetName;
    heightTextureAssetName;
    emissiveTextureAssetName;
    alphaTextureAssetName;
    customTextures;
    /** @internal */
    constructor(id, name, shaderName, renderMode, baseColor, metallic, roughness, normalStrength, emissiveColor, emissiveIntensity, glowIntensity, tiling, offset, alphaCutoff, isDoubleSided, albedoTextureAssetName, normalTextureAssetName, metallicTextureAssetName, roughnessTextureAssetName, heightTextureAssetName, emissiveTextureAssetName, alphaTextureAssetName, customTextures) {
        this.id = id;
        this.name = name;
        this.shaderName = shaderName;
        this.renderMode = renderMode;
        this.baseColor = baseColor;
        this.metallic = metallic;
        this.roughness = roughness;
        this.normalStrength = normalStrength;
        this.emissiveColor = emissiveColor;
        this.emissiveIntensity = emissiveIntensity;
        this.glowIntensity = glowIntensity;
        this.tiling = tiling;
        this.offset = offset;
        this.alphaCutoff = alphaCutoff;
        this.isDoubleSided = isDoubleSided;
        this.albedoTextureAssetName = albedoTextureAssetName;
        this.normalTextureAssetName = normalTextureAssetName;
        this.metallicTextureAssetName = metallicTextureAssetName;
        this.roughnessTextureAssetName = roughnessTextureAssetName;
        this.heightTextureAssetName = heightTextureAssetName;
        this.emissiveTextureAssetName = emissiveTextureAssetName;
        this.alphaTextureAssetName = alphaTextureAssetName;
        this.customTextures = Object.freeze(customTextures.slice());
    }
}
export class SkinnedModel {
    assetName;
    sourcePath;
    id;
    name;
    rootNodeId;
    parts;
    meshes;
    skinningData;
    vertexCount;
    indexCount;
    subMeshCount;
    disposed = false;
    /** @internal */
    constructor(assetName, sourcePath, id, name, rootNodeId, parts) {
        this.assetName = assetName;
        this.sourcePath = sourcePath;
        this.id = id;
        this.name = name;
        this.rootNodeId = rootNodeId;
        if (assetName.trim().length === 0)
            throw new Error("A skinned-model asset name is required.");
        if (sourcePath.trim().length === 0)
            throw new Error("A skinned-model source path is required.");
        if (id.trim().length === 0 || name.trim().length === 0 || rootNodeId.trim().length === 0) {
            throw new Error("Skinned-model identity fields cannot be empty.");
        }
        if (parts === undefined || parts === null)
            throw new TypeError("parts cannot be null.");
        if (parts.length === 0)
            throw new Error("SkinnedModel requires at least one part.");
        this.parts = Object.freeze(parts.slice());
        const first = parts[0];
        if (first === undefined)
            throw new Error("SkinnedModel first part is missing.");
        this.skinningData = first.skinningData;
        const meshes = [];
        let vertexCount = 0, indexCount = 0, subMeshCount = 0;
        for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
            const part = parts[partIndex];
            if (part === undefined)
                throw new Error("SkinnedModel contains an invalid part.");
            if (part.skinningData.bones.length !== this.skinningData.bones.length ||
                part.skinningData.clips !== this.skinningData.clips) {
                throw new Error("Skinned parts do not share the canonical animation graph.");
            }
            vertexCount = SkinnedModel.checkedCount(vertexCount, part.vertexCount);
            indexCount = SkinnedModel.checkedCount(indexCount, part.indexCount);
            subMeshCount = SkinnedModel.checkedCount(subMeshCount, part.subMeshCount);
            for (let meshIndex = 0; meshIndex < part.meshes.length; meshIndex += 1) {
                const mesh = part.meshes[meshIndex];
                if (mesh !== undefined)
                    meshes.push(mesh);
            }
        }
        this.meshes = Object.freeze(meshes);
        this.vertexCount = vertexCount;
        this.indexCount = indexCount;
        this.subMeshCount = subMeshCount;
    }
    get meshId() { return this.parts.length === 1 ? this.parts[0]?.meshId ?? "" : ""; }
    get partCount() { return this.parts.length; }
    get materialData() {
        const material = this.parts[0]?.materials[0];
        if (material === undefined)
            throw new Error("SkinnedModel has no material.");
        return material;
    }
    get materialId() { return this.materialData.id; }
    get materialName() { return this.materialData.name; }
    get materialShaderName() { return this.materialData.shaderName; }
    get materialRenderMode() { return this.materialData.renderMode; }
    get baseColor() { return this.materialData.baseColor; }
    get metallic() { return this.materialData.metallic; }
    get roughness() { return this.materialData.roughness; }
    get normalStrength() { return this.materialData.normalStrength; }
    get emissiveColor() { return this.materialData.emissiveColor; }
    get emissiveIntensity() { return this.materialData.emissiveIntensity; }
    get glowIntensity() { return this.materialData.glowIntensity; }
    get textureTiling() { return this.materialData.tiling; }
    get textureOffset() { return this.materialData.offset; }
    get alphaCutoff() { return this.materialData.alphaCutoff; }
    get isDoubleSided() { return this.materialData.isDoubleSided; }
    get albedoTextureAssetName() { return this.materialData.albedoTextureAssetName; }
    get normalTextureAssetName() { return this.materialData.normalTextureAssetName; }
    get metallicTextureAssetName() { return this.materialData.metallicTextureAssetName; }
    dispose() {
        if (this.disposed)
            return;
        for (let index = this.parts.length - 1; index >= 0; index -= 1)
            this.parts[index]?.dispose();
        this.disposed = true;
    }
    static checkedCount(current, addition) {
        const result = current + addition;
        if (!Number.isSafeInteger(result) || result > INT32_MAX)
            throw new RangeError("Skinned model count exceeds Int32 range.");
        return result;
    }
}
