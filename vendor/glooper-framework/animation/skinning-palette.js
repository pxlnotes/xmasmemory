import { Matrix } from "../math/matrix.js";
import { SKINNING_CONFIG } from "./skinning-config.js";
export class SkinningPalette {
    bindPoses;
    transformsValue;
    constructor(partSkinningData) {
        if (partSkinningData === undefined || partSkinningData === null)
            throw new TypeError("partSkinningData cannot be null.");
        const count = partSkinningData.bones.length;
        if (count <= 0 || count > SKINNING_CONFIG.maximumBones) {
            throw new Error("Skinning palette bone count is invalid.");
        }
        this.bindPoses = new Array(count);
        this.transformsValue = new Array(count);
        for (let index = 0; index < count; index += 1) {
            const bone = partSkinningData.bones[index];
            if (bone === undefined || bone.index !== index || !SkinningPalette.isFinite(bone.bindPose) ||
                !SkinningPalette.isFinite(bone.bindModelPose))
                throw new Error(`Part bone ${index} has invalid palette metadata.`);
            this.bindPoses[index] = bone.bindPose.clone();
            const initial = Matrix.multiply(bone.bindPose, bone.bindModelPose);
            if (!SkinningPalette.isFinite(initial))
                throw new Error(`Part bone ${index} produced a non-finite bind palette.`);
            this.transformsValue[index] = initial;
        }
    }
    get boneCount() { return this.transformsValue.length; }
    get transforms() { return this.transformsValue; }
    update(sharedModelPose) {
        if (sharedModelPose === undefined || sharedModelPose === null)
            throw new TypeError("sharedModelPose cannot be null.");
        if (sharedModelPose.length !== this.transformsValue.length) {
            throw new Error("Shared pose bone count does not match the palette.");
        }
        for (let index = 0; index < this.transformsValue.length; index += 1) {
            const pose = sharedModelPose[index], bind = this.bindPoses[index];
            if (pose === undefined || bind === undefined)
                throw new Error("Pose is incomplete.");
            const transform = Matrix.multiply(bind, pose);
            if (!SkinningPalette.isFinite(pose) || !SkinningPalette.isFinite(transform)) {
                throw new Error(`Shared animation produced a non-finite transform for bone ${index}.`);
            }
            this.transformsValue[index] = transform;
        }
    }
    static isFinite(matrix) {
        const values = matrix.toArray();
        for (let index = 0; index < values.length; index += 1)
            if (!Number.isFinite(values[index]))
                return false;
        return true;
    }
}
