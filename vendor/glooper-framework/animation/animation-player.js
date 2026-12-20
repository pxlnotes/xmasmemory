import { Matrix } from "../math/matrix.js";
import { SkinningData } from "./skinning-data.js";
import { ANIMATION_PLAYER_CONFIG as CONFIG } from "./animation-player-config.js";
export class AnimationPlayer {
    skinningData;
    static defaultTransitionDurationSeconds = CONFIG.defaultTransitionDurationSeconds;
    runtimeClips;
    currentPose;
    sampledTargetPose;
    transitionSourcePose;
    boneTransformsValue;
    skinTransformsValue;
    currentRuntimeClip;
    currentTimeSecondsValue = 0;
    playbackSpeedValue = 1;
    complete = false;
    transitioning = false;
    transitionElapsedSeconds = 0;
    transitionDurationSeconds = 0;
    constructor(skinningData) {
        this.skinningData = skinningData;
        if (skinningData === undefined || skinningData === null)
            throw new TypeError("skinningData cannot be null.");
        const boneCount = skinningData.bones.length;
        if (boneCount <= 0 || boneCount > SkinningData.maximumBones) {
            throw new Error(`Animation data must contain between 1 and ${SkinningData.maximumBones} bones.`);
        }
        const clips = new Array(skinningData.clips.length);
        for (let index = 0; index < clips.length; index += 1) {
            const clip = skinningData.clips[index];
            if (clip === undefined)
                throw new Error("Animation clip is missing.");
            clips[index] = AnimationPlayer.buildRuntimeClip(clip, boneCount);
        }
        this.runtimeClips = clips;
        this.currentPose = new Array(boneCount);
        this.sampledTargetPose = new Array(boneCount);
        this.transitionSourcePose = new Array(boneCount);
        this.boneTransformsValue = new Array(boneCount);
        this.skinTransformsValue = new Array(boneCount);
        for (let index = 0; index < boneCount; index += 1) {
            const bone = skinningData.bones[index];
            if (bone === undefined)
                throw new Error("Animation bone is missing.");
            const bind = AnimationPlayer.decompose(bone.bindModelPose, `bind model pose for bone ${index}`);
            this.currentPose[index] = bind;
            this.sampledTargetPose[index] = bind;
            this.transitionSourcePose[index] = bind;
        }
        this.updateMatricesAndPalette();
    }
    get currentClip() { return this.currentRuntimeClip?.clip; }
    get currentTimeSeconds() { return this.currentTimeSecondsValue; }
    get isPlaying() { return this.currentRuntimeClip !== undefined; }
    get isComplete() { return this.complete; }
    get isTransitioning() { return this.transitioning; }
    get boneTransforms() { return this.boneTransformsValue; }
    get skinTransforms() { return this.skinTransformsValue; }
    get playbackSpeed() { return this.playbackSpeedValue; }
    set playbackSpeed(value) {
        const converted = Math.fround(value);
        if (!Number.isFinite(converted) || converted < 0)
            throw new RangeError("Playback speed must be finite and non-negative.");
        this.playbackSpeedValue = converted;
    }
    play(clipNameOrClip, restart = false, transitionDurationSeconds = CONFIG.defaultTransitionDurationSeconds) {
        transitionDurationSeconds = Math.fround(transitionDurationSeconds);
        if (!Number.isFinite(transitionDurationSeconds) || transitionDurationSeconds < 0) {
            throw new RangeError("Transition duration must be finite and non-negative.");
        }
        let runtime;
        if (typeof clipNameOrClip === "string") {
            const key = clipNameOrClip.trim().toLowerCase();
            if (key.length === 0)
                throw new Error("Animation clip name or id is required.");
            for (let index = 0; index < this.runtimeClips.length; index += 1) {
                const candidate = this.runtimeClips[index];
                if (candidate !== undefined && (candidate.clip.name.toLowerCase() === key ||
                    candidate.clip.id.toLowerCase() === key)) {
                    runtime = candidate;
                    break;
                }
            }
        }
        else {
            for (let index = 0; index < this.runtimeClips.length; index += 1) {
                const candidate = this.runtimeClips[index];
                if (candidate?.clip === clipNameOrClip) {
                    runtime = candidate;
                    break;
                }
            }
        }
        if (runtime === undefined)
            throw new Error("The requested animation clip was not found.");
        if (!restart && runtime === this.currentRuntimeClip)
            return;
        const hasSource = this.currentRuntimeClip !== undefined;
        if (hasSource && transitionDurationSeconds > 0) {
            AnimationPlayer.copyPose(this.currentPose, this.transitionSourcePose);
        }
        this.currentRuntimeClip = runtime;
        this.currentTimeSecondsValue = 0;
        this.complete = false;
        AnimationPlayer.samplePose(runtime, 0, this.sampledTargetPose);
        this.transitioning = hasSource && transitionDurationSeconds > 0;
        this.transitionElapsedSeconds = 0;
        this.transitionDurationSeconds = this.transitioning ? transitionDurationSeconds : 0;
        if (!this.transitioning) {
            AnimationPlayer.copyPose(this.sampledTargetPose, this.currentPose);
            this.updateMatricesAndPalette();
        }
    }
    setCurrentTime(timeSeconds) {
        timeSeconds = Math.fround(timeSeconds);
        if (!Number.isFinite(timeSeconds) || timeSeconds < 0) {
            throw new RangeError("Animation time must be finite and non-negative.");
        }
        const runtime = this.currentRuntimeClip;
        if (runtime === undefined)
            throw new Error("No animation clip is currently playing.");
        const duration = runtime.clip.durationSeconds;
        if (!Number.isFinite(duration) || duration <= 0)
            throw new Error("The current animation clip duration must be finite and positive.");
        if (runtime.clip.isLooping) {
            this.currentTimeSecondsValue = timeSeconds % duration;
            this.complete = false;
        }
        else {
            this.currentTimeSecondsValue = Math.min(timeSeconds, duration);
            this.complete = this.currentTimeSecondsValue >= duration;
        }
        this.update(0);
    }
    update(gameTimeOrSeconds) {
        if (gameTimeOrSeconds === undefined || gameTimeOrSeconds === null)
            throw new TypeError("gameTime cannot be null.");
        const elapsedSeconds = typeof gameTimeOrSeconds === "number" ?
            Math.fround(gameTimeOrSeconds) : Math.fround(gameTimeOrSeconds.elapsedGameTimeMs / 1000);
        if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
            throw new RangeError("Elapsed time must be finite and non-negative.");
        }
        const runtime = this.currentRuntimeClip;
        if (runtime === undefined)
            return;
        const scaled = Math.fround(elapsedSeconds * this.playbackSpeedValue);
        if (!Number.isFinite(scaled))
            throw new Error("Scaled animation time is not finite.");
        this.advanceCurrentClip(scaled);
        AnimationPlayer.samplePose(runtime, this.currentTimeSecondsValue, this.sampledTargetPose);
        if (this.transitioning) {
            this.transitionElapsedSeconds = Math.fround(Math.min(Math.fround(this.transitionElapsedSeconds + elapsedSeconds), this.transitionDurationSeconds));
            const amount = this.transitionDurationSeconds <= 0 ? 1 :
                Math.fround(this.transitionElapsedSeconds / this.transitionDurationSeconds);
            for (let index = 0; index < this.currentPose.length; index += 1) {
                const source = this.transitionSourcePose[index], target = this.sampledTargetPose[index];
                if (source === undefined || target === undefined)
                    throw new Error("Animation pose is incomplete.");
                this.currentPose[index] = AnimationPlayer.interpolate(source, target, amount);
            }
            if (amount >= 1)
                this.transitioning = false;
        }
        else
            AnimationPlayer.copyPose(this.sampledTargetPose, this.currentPose);
        this.updateMatricesAndPalette();
    }
    advanceCurrentClip(elapsedSeconds) {
        const clip = this.currentRuntimeClip?.clip;
        if (clip === undefined)
            return;
        const next = Math.fround(this.currentTimeSecondsValue + elapsedSeconds);
        if (!Number.isFinite(next))
            throw new Error("Animation playback time is not finite.");
        if (clip.isLooping) {
            this.currentTimeSecondsValue = next >= clip.durationSeconds ?
                Math.fround(next % clip.durationSeconds) : next;
            this.complete = false;
        }
        else if (next >= clip.durationSeconds) {
            this.currentTimeSecondsValue = clip.durationSeconds;
            this.complete = true;
        }
        else {
            this.currentTimeSecondsValue = next;
            this.complete = false;
        }
    }
    updateMatricesAndPalette() {
        for (let index = 0; index < this.currentPose.length; index += 1) {
            const pose = this.currentPose[index], bone = this.skinningData.bones[index];
            if (pose === undefined || bone === undefined)
                throw new Error("Animation pose is incomplete.");
            const model = AnimationPlayer.compose(pose);
            const skin = Matrix.multiply(bone.bindPose, model);
            if (!AnimationPlayer.isFiniteMatrix(model) || !AnimationPlayer.isFiniteMatrix(skin)) {
                throw new Error(`Animation produced a non-finite transform for bone ${index}.`);
            }
            this.boneTransformsValue[index] = model;
            this.skinTransformsValue[index] = skin;
        }
    }
    static buildRuntimeClip(clip, boneCount) {
        if (clip.frames.length === 0)
            throw new Error(`Animation clip '${clip.name}' contains no frames.`);
        const transforms = new Array(clip.frames.length * boneCount);
        for (let frameIndex = 0; frameIndex < clip.frames.length; frameIndex += 1) {
            const frame = clip.frames[frameIndex];
            if (frame === undefined || frame.boneTransforms.length !== boneCount) {
                throw new Error(`Animation clip '${clip.name}' has an invalid frame.`);
            }
            for (let boneIndex = 0; boneIndex < boneCount; boneIndex += 1) {
                const matrix = frame.boneTransforms[boneIndex];
                if (matrix === undefined)
                    throw new Error("Animation transform is missing.");
                transforms[frameIndex * boneCount + boneIndex] = AnimationPlayer.decompose(matrix, `clip '${clip.name}', frame ${frameIndex}, bone ${boneIndex}`);
            }
        }
        return { clip, frameTransforms: transforms };
    }
    static samplePose(runtime, timeSeconds, destination) {
        const frames = runtime.clip.frames, boneCount = destination.length;
        if (frames.length === 1 || timeSeconds <= (frames[0]?.timeSeconds ?? 0)) {
            AnimationPlayer.copyFrame(runtime, 0, destination);
            return;
        }
        const last = frames.length - 1;
        if (timeSeconds >= (frames[last]?.timeSeconds ?? 0)) {
            AnimationPlayer.copyFrame(runtime, last, destination);
            return;
        }
        let lower = 0, upper = last;
        while (upper - lower > 1) {
            const middle = lower + Math.floor((upper - lower) / 2);
            if ((frames[middle]?.timeSeconds ?? Number.POSITIVE_INFINITY) <= timeSeconds)
                lower = middle;
            else
                upper = middle;
        }
        const lowerTime = frames[lower]?.timeSeconds ?? 0, upperTime = frames[upper]?.timeSeconds ?? 0;
        const duration = upperTime - lowerTime;
        if (!Number.isFinite(duration) || duration <= 0)
            throw new Error(`Animation clip '${runtime.clip.name}' has invalid frame timing.`);
        const amount = Math.fround(Math.max(0, Math.min(1, Math.fround(Math.fround(timeSeconds - lowerTime) / duration))));
        for (let index = 0; index < boneCount; index += 1) {
            const source = runtime.frameTransforms[lower * boneCount + index];
            const target = runtime.frameTransforms[upper * boneCount + index];
            if (source === undefined || target === undefined)
                throw new Error("Animation sample is incomplete.");
            destination[index] = AnimationPlayer.interpolate(source, target, amount);
        }
    }
    static copyFrame(runtime, frameIndex, destination) {
        const offset = frameIndex * destination.length;
        for (let index = 0; index < destination.length; index += 1) {
            const source = runtime.frameTransforms[offset + index];
            if (source === undefined)
                throw new Error("Animation frame is incomplete.");
            destination[index] = source;
        }
    }
    static copyPose(source, destination) {
        for (let index = 0; index < source.length; index += 1) {
            const value = source[index];
            if (value === undefined)
                throw new Error("Animation pose is incomplete.");
            destination[index] = value;
        }
    }
    static decompose(matrix, context) {
        if (!AnimationPlayer.isFiniteMatrix(matrix))
            throw new Error(`Animation transform is non-finite: ${context}.`);
        let sx = Math.hypot(matrix.m11, matrix.m12, matrix.m13);
        let sy = Math.hypot(matrix.m21, matrix.m22, matrix.m23);
        let sz = Math.hypot(matrix.m31, matrix.m32, matrix.m33);
        if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz) || sx <= 0 || sy <= 0 || sz <= 0) {
            throw new Error(`Animation transform cannot be decomposed into TRS: ${context}.`);
        }
        const determinant = matrix.m11 * (matrix.m22 * matrix.m33 - matrix.m23 * matrix.m32) -
            matrix.m12 * (matrix.m21 * matrix.m33 - matrix.m23 * matrix.m31) +
            matrix.m13 * (matrix.m21 * matrix.m32 - matrix.m22 * matrix.m31);
        if (determinant < 0) {
            if (sx >= sy && sx >= sz)
                sx = -sx;
            else if (sy >= sz)
                sy = -sy;
            else
                sz = -sz;
        }
        const rotation = AnimationPlayer.quaternionFromRows(matrix.m11 / sx, matrix.m12 / sx, matrix.m13 / sx, matrix.m21 / sy, matrix.m22 / sy, matrix.m23 / sy, matrix.m31 / sz, matrix.m32 / sz, matrix.m33 / sz);
        if (!Number.isFinite(rotation.x) || !Number.isFinite(rotation.y) || !Number.isFinite(rotation.z) || !Number.isFinite(rotation.w)) {
            throw new Error(`Animation transform cannot be decomposed into TRS: ${context}.`);
        }
        return { scaleX: Math.fround(sx), scaleY: Math.fround(sy), scaleZ: Math.fround(sz), rotation,
            translationX: matrix.m41, translationY: matrix.m42, translationZ: matrix.m43 };
    }
    static compose(value) {
        const q = value.rotation, xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z;
        const xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z;
        const wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
        return new Matrix(value.scaleX * (1 - 2 * (yy + zz)), value.scaleX * 2 * (xy + wz), value.scaleX * 2 * (xz - wy), 0, value.scaleY * 2 * (xy - wz), value.scaleY * (1 - 2 * (xx + zz)), value.scaleY * 2 * (yz + wx), 0, value.scaleZ * 2 * (xz + wy), value.scaleZ * 2 * (yz - wx), value.scaleZ * (1 - 2 * (xx + yy)), 0, value.translationX, value.translationY, value.translationZ, 1);
    }
    static interpolate(a, b, t) {
        const amount = Math.max(0, Math.min(1, t));
        return { scaleX: Math.fround(a.scaleX + Math.fround((b.scaleX - a.scaleX) * amount)),
            scaleY: Math.fround(a.scaleY + Math.fround((b.scaleY - a.scaleY) * amount)),
            scaleZ: Math.fround(a.scaleZ + Math.fround((b.scaleZ - a.scaleZ) * amount)),
            rotation: AnimationPlayer.slerp(a.rotation, b.rotation, amount),
            translationX: Math.fround(a.translationX + Math.fround((b.translationX - a.translationX) * amount)),
            translationY: Math.fround(a.translationY + Math.fround((b.translationY - a.translationY) * amount)),
            translationZ: Math.fround(a.translationZ + Math.fround((b.translationZ - a.translationZ) * amount)) };
    }
    static slerp(a, b, t) {
        let bx = b.x, by = b.y, bz = b.z, bw = b.w;
        let dot = a.x * bx + a.y * by + a.z * bz + a.w * bw;
        if (dot < 0) {
            dot = -dot;
            bx = -bx;
            by = -by;
            bz = -bz;
            bw = -bw;
        }
        let x, y, z, w;
        if (dot > 0.9995) {
            x = a.x + (bx - a.x) * t;
            y = a.y + (by - a.y) * t;
            z = a.z + (bz - a.z) * t;
            w = a.w + (bw - a.w) * t;
        }
        else {
            const theta = Math.acos(Math.max(-1, Math.min(1, dot)));
            const sinTheta = Math.sin(theta), left = Math.sin((1 - t) * theta) / sinTheta;
            const right = Math.sin(t * theta) / sinTheta;
            x = a.x * left + bx * right;
            y = a.y * left + by * right;
            z = a.z * left + bz * right;
            w = a.w * left + bw * right;
        }
        return AnimationPlayer.normalizeQuaternion({ x, y, z, w });
    }
    static quaternionFromRows(m11, m12, m13, m21, m22, m23, m31, m32, m33) {
        const trace = m11 + m22 + m33;
        let x, y, z, w;
        if (trace > 0) {
            const s = Math.sqrt(trace + 1) * 2;
            w = 0.25 * s;
            x = (m23 - m32) / s;
            y = (m31 - m13) / s;
            z = (m12 - m21) / s;
        }
        else if (m11 > m22 && m11 > m33) {
            const s = Math.sqrt(1 + m11 - m22 - m33) * 2;
            w = (m23 - m32) / s;
            x = 0.25 * s;
            y = (m12 + m21) / s;
            z = (m13 + m31) / s;
        }
        else if (m22 > m33) {
            const s = Math.sqrt(1 + m22 - m11 - m33) * 2;
            w = (m31 - m13) / s;
            x = (m12 + m21) / s;
            y = 0.25 * s;
            z = (m23 + m32) / s;
        }
        else {
            const s = Math.sqrt(1 + m33 - m11 - m22) * 2;
            w = (m12 - m21) / s;
            x = (m13 + m31) / s;
            y = (m23 + m32) / s;
            z = 0.25 * s;
        }
        return AnimationPlayer.normalizeQuaternion({ x, y, z, w });
    }
    static normalizeQuaternion(q) {
        const length = Math.hypot(q.x, q.y, q.z, q.w);
        if (!Number.isFinite(length) || length <= CONFIG.quaternionLengthEpsilon) {
            throw new Error("Animation rotation is invalid.");
        }
        return { x: q.x / length, y: q.y / length, z: q.z / length, w: q.w / length };
    }
    static isFiniteMatrix(matrix) {
        const values = matrix.toArray();
        for (let index = 0; index < values.length; index += 1) {
            if (!Number.isFinite(values[index]))
                return false;
        }
        return true;
    }
}
