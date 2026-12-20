import { Vector2, Vector3, Vector4 } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { range } from "./lighting-config.js";
export const POST_CONFIG = Object.freeze({
    parameters: "Parameters", settings: "Settings", flags: "Flags", texel: "Texel", time: "Time", source: "Source", position: "PositionBuffer", depth: "DepthBuffer", normal: "NormalBuffer",
    tint: "Tint", lift: "Lift", gain: "Gain", extraControls: "ExtraControls", camera: "CameraPosition", farPlane: "FarPlane", inverseView: "InverseView", inverseProjection: "InverseProjection",
    history: "History", historyDepth: "HistoryDepth", previousViewProjection: "PreviousViewProjection", previousView: "PreviousView", historyValid: "HistoryValid",
    jitterPeriod: 8, cameraCutDistance: 80, cameraCutDirection: .5, textureSlots: 16,
    fog: "fog", extract: "bloom-extract", blur: "bloom-blur", downsample: "bloom-downsample", bloomComposite: "bloom-composite", temporal: "temporal", tonemap: "tonemap", dof: "depth-of-field", motion: "motion-blur", chromatic: "chromatic",
    fogModes: "FogModes", heightParameters: "HeightParameters", distanceColor: "DistanceColor", heightColor: "HeightColor", skyColor: "FogSky", groundColor: "FogGround", distanceScale: .025, legacyHeightScale: .001,
    bloomParameters: new Vector4(5.5, .5, 2, 1), bloomSourceStrength: new Vector2(0, 1), bloomLevels: 5, bloomRadius: 4, bloomSpread: 1, bloomCompositeStrength: .30,
    bloomLevelWeights: new Vector4(.30, .25, .20, .15), bloomLastWeight: .10, bloomSamplers: Object.freeze(["Bloom0", "Bloom1", "Bloom2", "Bloom3", "Bloom4"]), bloomEmissive: "EmissiveBuffer", bloomGlow: "GlowBuffer", bloomSource: "SourceStrength", weights: "Weights", wideWeight: "WideWeight",
    dofModes: "DofModes", dofSampling: "DofSampling", sampleCount: "SampleCount",
    blockMask: "PortalBlockMask", historyBlock: "PortalHistoryBlock", hasBlockMask: "PortalHasBlockMask", blockSlot: 9, historyBlockSlot: 10,
    waterReactiveEnabled: "WaterReactiveEnabled", waterReactive: "WaterReactive", previousWaterReactive: "PreviousWaterReactive", waterSlot: 7, previousWaterSlot: 8,
    particleReactiveEnabled: "ParticleReactiveEnabled", particleReactive: "ParticleReactive", previousParticleReactive: "PreviousParticleReactive", particleSlot: 5, previousParticleSlot: 6,
});
export var FogFormula;
(function (FogFormula) {
    FogFormula[FogFormula["legacy"] = 0] = "legacy";
    FogFormula[FogFormula["referenceRadial"] = 1] = "referenceRadial";
})(FogFormula || (FogFormula = {}));
export var DofDistanceMode;
(function (DofDistanceMode) {
    DofDistanceMode[DofDistanceMode["viewDepth"] = 0] = "viewDepth";
    DofDistanceMode[DofDistanceMode["radialDistance"] = 1] = "radialDistance";
})(DofDistanceMode || (DofDistanceMode = {}));
export var DofFocusMode;
(function (DofFocusMode) {
    DofFocusMode[DofFocusMode["legacy"] = 0] = "legacy";
    DofFocusMode[DofFocusMode["focusRange"] = 1] = "focusRange";
    DofFocusMode[DofFocusMode["farRange"] = 2] = "farRange";
})(DofFocusMode || (DofFocusMode = {}));
export function bounds(v, min, max) { range(v.x, min.x, max.x, "Postprocess setting"); range(v.y, min.y, max.y, "Postprocess setting"); range(v.z, min.z, max.z, "Postprocess setting"); range(v.w, min.w, max.w, "Postprocess setting"); }
export function postColor(v) { range(v.x, 0, 65504, "Postprocess color"); range(v.y, 0, 65504, "Postprocess color"); range(v.z, 0, 65504, "Postprocess color"); }
export class FogSettings {
    formula = FogFormula.legacy;
    distanceEnabled = true;
    heightEnabled = true;
    start = 12;
    end = 60;
    density = .015;
    height = 0;
    heightFalloff = .45;
    heightDensity = .015;
    distanceColor = new Vector3(.48, .62, .84);
    heightColor = new Vector3(.10, .08, .07);
    clone() { const r = Object.assign(new FogSettings(), this); r.distanceColor = this.distanceColor.clone(); r.heightColor = this.heightColor.clone(); return r; }
    validate() { range(this.formula, 0, 1, "Fog formula"); if (!Number.isInteger(this.formula))
        throw new RangeError("Invalid fog formula."); range(this.start, 0, CAMERA_CONFIG.farPlane, "Fog start"); range(this.end, this.start, CAMERA_CONFIG.farPlane, "Fog end"); if (this.end <= this.start)
        throw new RangeError("Fog end must follow start."); range(this.density, 0, 100, "Fog density"); range(this.height, -CAMERA_CONFIG.farPlane, CAMERA_CONFIG.farPlane, "Fog height"); range(this.heightFalloff, 0, 100, "Fog falloff"); range(this.heightDensity, 0, 100, "Height density"); postColor(this.distanceColor); postColor(this.heightColor); }
}
export class DofSettings {
    distanceMode = DofDistanceMode.viewDepth;
    focusMode = DofFocusMode.legacy;
    focusDistance = 4;
    focusRange = 2;
    maxBlurPixels = 4;
    farStart = 8;
    farEnd = 30;
    epsilon = .001;
    cocThreshold = 0;
    axialOffset = 1;
    diagonalOffset = .7;
    centerWeight = .2;
    axialWeight = .12;
    diagonalWeight = .08;
    clone() { return Object.assign(new DofSettings(), this); }
    validate() { range(this.distanceMode, 0, 1, "DOF distance mode"); range(this.focusMode, 0, 2, "DOF focus mode"); if (!Number.isInteger(this.distanceMode) || !Number.isInteger(this.focusMode))
        throw new RangeError("Invalid DOF mode."); range(this.focusDistance, 0, CAMERA_CONFIG.farPlane, "Focus distance"); range(this.focusRange, .00001, CAMERA_CONFIG.farPlane, "Focus range"); range(this.maxBlurPixels, 0, 64, "DOF blur"); range(this.farStart, 0, CAMERA_CONFIG.farPlane, "DOF far start"); range(this.farEnd, this.farStart, CAMERA_CONFIG.farPlane, "DOF far end"); if (this.farEnd <= this.farStart)
        throw new RangeError("Invalid DOF far interval."); range(this.epsilon, .00001, 1, "DOF epsilon"); range(this.cocThreshold, 0, 1, "DOF threshold"); range(this.axialOffset, 0, 4, "Axial offset"); range(this.diagonalOffset, 0, 4, "Diagonal offset"); range(this.centerWeight, .00001, 4, "Center weight"); range(this.axialWeight, 0, 4, "Axial weight"); range(this.diagonalWeight, 0, 4, "Diagonal weight"); }
}
export class PostSettings {
    temporal = new Vector4(.72, .85, 1.15, .01);
    temporalControls = new Vector4(10, 64, .72, .01);
    tonemap = new Vector4(.58, .94, .94, 1);
    sCurve = .005;
    tint = Vector3.one;
    lift = Vector3.zero;
    gain = Vector3.one;
    motion = new Vector4(14, .18, 8, 0);
    motionControls = new Vector4(1, 1, 1, .70710678);
    chromatic = new Vector4(1.27, .148, 2, .70710678);
    clone() { const r = Object.assign(new PostSettings(), this); r.temporal = this.temporal.clone(); r.temporalControls = this.temporalControls.clone(); r.tonemap = this.tonemap.clone(); r.tint = this.tint.clone(); r.lift = this.lift.clone(); r.gain = this.gain.clone(); r.motion = this.motion.clone(); r.motionControls = this.motionControls.clone(); r.chromatic = this.chromatic.clone(); return r; }
    validate() {
        bounds(this.temporal, new Vector4(0), new Vector4(1, 2, 4, 1));
        bounds(this.temporalControls, new Vector4(0, 0, 0, .00001), new Vector4(100, 4096, 1, 1));
        if (this.temporal.y > this.temporal.z)
            throw new RangeError("Invalid temporal clamp.");
        bounds(this.tonemap, new Vector4(.00001, 0, 0, .00001), new Vector4(32, 4, 4, 4));
        range(this.sCurve, 0, 1, "S curve");
        postColor(this.tint);
        postColor(this.gain);
        range(this.lift.x, -4, 4, "Lift");
        range(this.lift.y, -4, 4, "Lift");
        range(this.lift.z, -4, 4, "Lift");
        bounds(this.motion, new Vector4(0), new Vector4(128, 1, 128, 1));
        bounds(this.motionControls, new Vector4(0, 0, 0, .00001), new Vector4(4));
        bounds(this.chromatic, new Vector4(0, 0, 0, .00001), new Vector4(16, .9999, 16, 4));
    }
}
