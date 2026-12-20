import { SkinningPalette } from "../animation/skinning-palette.js";
import { SkinningData } from "../animation/skinning-data.js";
import { Matrix } from "../math/matrix.js";
import { Effect } from "./effect.js";
import { ModelMesh } from "./model-mesh.js";
import { ModelMeshPart } from "./model-mesh-part.js";
import { VertexPositionNormalTextureSkinning } from "./vertex-position-normal-texture-skinning.js";
class PendingSkinnedEffect extends Effect {
    apply() {
        throw new Error("Assign a rendering effect before drawing skinned geometry.");
    }
}
export class SkinnedModelPart {
    id;
    name;
    rootNodeId;
    meshId;
    sceneNodeId;
    sceneTransform;
    meshData;
    skinningData;
    meshes;
    materials;
    disposed = false;
    /** @internal */
    constructor(graphicsDevice, id, name, rootNodeId, meshId, sceneNodeId, sceneTransform, meshData, skinningData, materials) {
        this.id = id;
        this.name = name;
        this.rootNodeId = rootNodeId;
        this.meshId = meshId;
        this.sceneNodeId = sceneNodeId;
        this.sceneTransform = sceneTransform;
        this.meshData = meshData;
        this.skinningData = skinningData;
        if (graphicsDevice === undefined || graphicsDevice === null)
            throw new TypeError("graphicsDevice cannot be null.");
        if (meshData === undefined || meshData === null)
            throw new TypeError("meshData cannot be null.");
        if (skinningData === undefined || skinningData === null)
            throw new TypeError("skinningData cannot be null.");
        if (materials === undefined || materials === null)
            throw new TypeError("materials cannot be null.");
        if (id.trim().length === 0 || name.trim().length === 0 ||
            rootNodeId.trim().length === 0 || meshId.trim().length === 0 ||
            sceneNodeId.trim().length === 0) {
            throw new Error("Skinned model part identity cannot be empty.");
        }
        const matrixValues = sceneTransform.toArray();
        for (let matrixIndex = 0; matrixIndex < matrixValues.length; matrixIndex += 1) {
            if (!Number.isFinite(matrixValues[matrixIndex])) {
                throw new Error("The skinned-model part scene transform must be finite.");
            }
        }
        if (materials.length !== meshData.subMeshes.length) {
            throw new Error("Each skinned submesh requires one material.");
        }
        for (let materialIndex = 0; materialIndex < materials.length; materialIndex += 1) {
            if (materials[materialIndex] === undefined || materials[materialIndex] === null) {
                throw new Error(`Skinned part '${id}' contains a null material at index ${materialIndex}.`);
            }
        }
        this.materials = Object.freeze(materials.slice());
        this.meshes = Object.freeze([SkinnedModelPart.createGpuMesh(graphicsDevice, name, meshData, skinningData)]);
    }
    get vertexCount() { return this.meshData.vertices.length; }
    get indexCount() { return this.meshData.indices.length; }
    get subMeshCount() { return this.meshData.subMeshes.length; }
    createSkinningPalette() {
        this.throwIfDisposed();
        return new SkinningPalette(this.skinningData);
    }
    dispose() {
        if (this.disposed)
            return;
        for (let index = this.meshes.length - 1; index >= 0; index -= 1)
            this.meshes[index]?.dispose();
        this.disposed = true;
    }
    static createGpuMesh(graphicsDevice, name, meshData, skinningData) {
        const boneCount = skinningData.bones.length;
        if (boneCount <= 0 || boneCount > SkinningData.maximumBones) {
            throw new Error(`Skinned GPU geometry requires between 1 and ${SkinningData.maximumBones} bones; found ${boneCount}.`);
        }
        if (skinningData.vertexWeights.length !== meshData.vertices.length) {
            throw new Error("Skinned vertex and weight counts differ.");
        }
        const vertices = new Array(meshData.vertices.length);
        for (let index = 0; index < vertices.length; index += 1) {
            const source = meshData.vertices[index], weight = skinningData.vertexWeights[index];
            if (source === undefined || weight === undefined || weight.vertexIndex !== index) {
                throw new Error("Skinned vertex weight ordering is invalid.");
            }
            const boneIndices = [weight.getBoneIndex(0), weight.getBoneIndex(1),
                weight.getBoneIndex(2), weight.getBoneIndex(3)];
            const weights = [weight.getWeight(0), weight.getWeight(1),
                weight.getWeight(2), weight.getWeight(3)];
            let weightSum = 0;
            for (let influenceIndex = 0; influenceIndex < 4; influenceIndex += 1) {
                const boneIndex = boneIndices[influenceIndex];
                const influenceWeight = weights[influenceIndex];
                if (!Number.isInteger(boneIndex) || boneIndex < 0 || boneIndex >= boneCount) {
                    throw new Error(`Vertex ${index}, influence ${influenceIndex} references an invalid bone.`);
                }
                if (!Number.isFinite(influenceWeight) || influenceWeight < 0 || influenceWeight > 1) {
                    throw new Error(`Vertex ${index}, influence ${influenceIndex} has an invalid weight.`);
                }
                weightSum = Math.fround(weightSum + influenceWeight);
            }
            if (!Number.isFinite(weightSum) || weightSum <= 1e-8) {
                throw new Error(`Vertex ${index} has a zero or non-finite weight sum.`);
            }
            const inverseWeightSum = Math.fround(1 / weightSum);
            vertices[index] = new VertexPositionNormalTextureSkinning(source.position, source.normal, source.textureCoordinate, boneIndices[0], boneIndices[1], boneIndices[2], boneIndices[3], Math.fround(weights[0] * inverseWeightSum), Math.fround(weights[1] * inverseWeightSum), Math.fround(weights[2] * inverseWeightSum), Math.fround(weights[3] * inverseWeightSum));
        }
        const parts = [];
        const pendingEffect = new PendingSkinnedEffect();
        try {
            for (let index = 0; index < meshData.subMeshes.length; index += 1) {
                const subMesh = meshData.subMeshes[index];
                if (subMesh === undefined || subMesh.indexCount <= 0)
                    throw new Error("Empty submesh.");
                const indices = meshData.indices.slice(subMesh.startIndex, subMesh.startIndex + subMesh.indexCount);
                parts.push(ModelMeshPart.create(graphicsDevice, vertices, indices, pendingEffect));
            }
            return new ModelMesh(name, parts);
        }
        catch (error) {
            for (let index = parts.length - 1; index >= 0; index -= 1)
                parts[index].dispose();
            throw error;
        }
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("SkinnedModelPart has been disposed.");
    }
}
