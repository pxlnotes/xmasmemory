import { Matrix } from "../math/matrix.js";
import { SKINNING_CONFIG } from "./skinning-config.js";
export class AnimationBone {
    index;
    parentIndex;
    name;
    path;
    bindPose;
    bindModelPose;
    constructor(index, parentIndex, name, path, bindPose, bindModelPose) {
        this.index = index;
        this.parentIndex = parentIndex;
        this.name = name;
        this.path = path;
        this.bindPose = bindPose;
        this.bindModelPose = bindModelPose;
        if (name === undefined || name === null)
            throw new TypeError("name cannot be null.");
        if (path === undefined || path === null)
            throw new TypeError("path cannot be null.");
        if (bindPose === undefined || bindPose === null)
            throw new TypeError("bindPose cannot be null.");
        if (bindModelPose === undefined || bindModelPose === null)
            throw new TypeError("bindModelPose cannot be null.");
    }
}
export class AnimationFrame {
    timeSeconds;
    boneTransforms;
    constructor(timeSeconds, boneTransforms) {
        this.timeSeconds = timeSeconds;
        if (boneTransforms === undefined || boneTransforms === null)
            throw new TypeError("boneTransforms cannot be null.");
        this.boneTransforms = boneTransforms.slice();
    }
}
export class AnimationClip {
    id;
    name;
    durationSeconds;
    frameRate;
    isLooping;
    frames;
    constructor(id, name, durationSeconds, frameRate, isLooping, frames) {
        this.id = id;
        this.name = name;
        this.durationSeconds = durationSeconds;
        this.frameRate = frameRate;
        this.isLooping = isLooping;
        if (id === undefined || id === null)
            throw new TypeError("id cannot be null.");
        if (name === undefined || name === null)
            throw new TypeError("name cannot be null.");
        if (frames === undefined || frames === null)
            throw new TypeError("frames cannot be null.");
        this.frames = frames.slice();
    }
}
export class SkinningVertexWeight {
    vertexIndex;
    boneIndices;
    weights;
    constructor(vertexIndex, boneIndices, weights) {
        this.vertexIndex = vertexIndex;
        if (boneIndices === undefined || boneIndices === null)
            throw new TypeError("boneIndices cannot be null.");
        if (weights === undefined || weights === null)
            throw new TypeError("weights cannot be null.");
        this.boneIndices = boneIndices;
        this.weights = weights;
    }
    getBoneIndex(index) {
        const value = this.boneIndices[index];
        if (value === undefined)
            throw new RangeError("Influence index must be in [0, 3].");
        return value;
    }
    getWeight(index) {
        const value = this.weights[index];
        if (value === undefined)
            throw new RangeError("Influence index must be in [0, 3].");
        return value;
    }
}
export class SkinningData {
    static maximumBones = SKINNING_CONFIG.maximumBones;
    bonesValue = [];
    vertexWeightsValue = [];
    clipsValue = [];
    get bones() { return this.bonesValue; }
    get vertexWeights() { return this.vertexWeightsValue; }
    get clips() { return this.clipsValue; }
    constructor(bones, vertexWeights, clips) {
        if (bones === undefined || bones === null)
            throw new TypeError("bones cannot be null.");
        if (vertexWeights === undefined || vertexWeights === null)
            throw new TypeError("vertexWeights cannot be null.");
        if (clips === undefined || clips === null)
            throw new TypeError("clips cannot be null.");
        this.bonesValue = bones.slice();
        this.vertexWeightsValue = vertexWeights.slice();
        this.clipsValue = clips.slice();
    }
    shareAnimationClipsFrom(canonical) {
        if (canonical === undefined || canonical === null)
            throw new TypeError("canonical cannot be null.");
        const result = Object.create(SkinningData.prototype);
        result.bonesValue = this.bonesValue;
        result.vertexWeightsValue = this.vertexWeightsValue;
        result.clipsValue = canonical.clipsValue;
        return result;
    }
}
