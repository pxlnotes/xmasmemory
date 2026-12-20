import { SKINNING_CONFIG } from "../animation/skinning-config.js";
import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
export class VertexPositionNormalTextureSkinning {
    static positionOffset = 0;
    static normalOffset = 12;
    static textureCoordinateOffset = 24;
    static boneIndicesOffset = 32;
    static boneWeightsOffset = 48;
    static vertexStride = 64;
    boneIndices;
    boneWeights;
    positionValue;
    normalValue;
    textureCoordinateValue;
    constructor(position, normal, textureCoordinate, boneIndex0, boneIndex1, boneIndex2, boneIndex3, boneWeight0, boneWeight1, boneWeight2, boneWeight3) {
        VertexPositionNormalTextureSkinning.validateVector3(position);
        VertexPositionNormalTextureSkinning.validateVector3(normal);
        VertexPositionNormalTextureSkinning.validateVector2(textureCoordinate);
        const indices = [boneIndex0, boneIndex1, boneIndex2, boneIndex3];
        const weights = [boneWeight0, boneWeight1, boneWeight2, boneWeight3];
        let weightSum = 0;
        for (let index = 0; index < 4; index += 1) {
            const boneIndex = indices[index] ?? -1;
            const weight = weights[index] ?? -1;
            if (!Number.isInteger(boneIndex) ||
                boneIndex < 0 || boneIndex >= SKINNING_CONFIG.maximumBones) {
                throw new RangeError("Bone index is outside the supported palette.");
            }
            if (!Number.isFinite(weight) || weight < 0 || weight > 1) {
                throw new RangeError("Bone weight must be finite and in [0, 1].");
            }
            weightSum += weight;
        }
        if (!Number.isFinite(weightSum) || weightSum <= SKINNING_CONFIG.weightEpsilon) {
            throw new Error("A skinned vertex must have a positive finite weight sum.");
        }
        this.positionValue = position.clone();
        this.normalValue = normal.clone();
        this.textureCoordinateValue = textureCoordinate.clone();
        this.boneIndices = indices;
        this.boneWeights = [
            Math.fround(boneWeight0 / weightSum),
            Math.fround(boneWeight1 / weightSum),
            Math.fround(boneWeight2 / weightSum),
            Math.fround(boneWeight3 / weightSum),
        ];
    }
    get position() { return this.positionValue.clone(); }
    get normal() { return this.normalValue.clone(); }
    get textureCoordinate() { return this.textureCoordinateValue.clone(); }
    get boneIndex0() { return this.boneIndices[0]; }
    get boneIndex1() { return this.boneIndices[1]; }
    get boneIndex2() { return this.boneIndices[2]; }
    get boneIndex3() { return this.boneIndices[3]; }
    get boneWeight0() { return this.boneWeights[0]; }
    get boneWeight1() { return this.boneWeights[1]; }
    get boneWeight2() { return this.boneWeights[2]; }
    get boneWeight3() { return this.boneWeights[3]; }
    /** @internal */
    writeTo(target, offset) {
        const values = [
            this.position.x, this.position.y, this.position.z,
            this.normal.x, this.normal.y, this.normal.z,
            this.textureCoordinate.x, this.textureCoordinate.y,
            this.boneIndices[0], this.boneIndices[1], this.boneIndices[2], this.boneIndices[3],
            this.boneWeights[0], this.boneWeights[1], this.boneWeights[2], this.boneWeights[3],
        ];
        for (let index = 0; index < values.length; index += 1) {
            target[offset + index] = values[index] ?? 0;
        }
    }
    static validateVector3(value) {
        if (!Number.isFinite(value.x) || !Number.isFinite(value.y) ||
            !Number.isFinite(value.z)) {
            throw new Error("Vector components must be finite.");
        }
    }
    static validateVector2(value) {
        if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) {
            throw new Error("Vector components must be finite.");
        }
    }
}
