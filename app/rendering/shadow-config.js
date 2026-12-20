import { Rectangle, Vector3, Vector4 } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { range } from "./lighting-config.js";
export var SunShadowMode;
(function (SunShadowMode) {
    SunShadowMode[SunShadowMode["standard"] = 0] = "standard";
    SunShadowMode[SunShadowMode["vsm"] = 1] = "vsm";
    SunShadowMode[SunShadowMode["cascade"] = 2] = "cascade";
    SunShadowMode[SunShadowMode["cascadeVsm"] = 3] = "cascadeVsm";
})(SunShadowMode || (SunShadowMode = {}));
export class LocalShadowSettings {
    normalOffset;
    biasBase;
    biasSlope;
    filterRadius;
    softness;
    blurStrength;
    blurRadiusScale;
    constructor(normalOffset, biasBase, biasSlope, filterRadius, softness, blurStrength, blurRadiusScale) {
        this.normalOffset = normalOffset;
        this.biasBase = biasBase;
        this.biasSlope = biasSlope;
        this.filterRadius = filterRadius;
        this.softness = softness;
        this.blurStrength = blurStrength;
        this.blurRadiusScale = blurRadiusScale;
    }
}
export const SHADOW_CONFIG = Object.freeze({
    neutral: new Uint8Array([255, 255, 255, 255]), cloudReceiverMap: "CloudReceiverMap", cloudReceiverSlot: 10,
    defaultMode: SunShadowMode.cascadeVsm, sunAtlasWidth: 3072, sunAtlasHeight: 2048, directionSize: 2048, spotSize: 1024, maximumLocal: 4,
    cascadeTiles: Object.freeze([new Rectangle(0, 0, 1536, 1536), new Rectangle(1536, 0, 1024, 1024), new Rectangle(1536, 1024, 512, 512)]),
    splits: new Vector3(4, 12, 30), transition: .1, radiusQuantization: 16,
    directionSlot: 7, pointSlot: 8, spotSlot: 9, pointAtlasWidth: 3072, pointAtlasShortHeight: 2048, pointAtlasTallHeight: 2560,
    atlasRects: Object.freeze([new Vector4(0, 0, 1024, 0), new Vector4(0, 0, 768, 1), new Vector4(0, 1536, 512, 1), new Vector4(1536, 1536, 384, 1)]),
    pointSizes: Object.freeze([1024, 768, 512, 384]), shadowedPoints: Object.freeze([0, 1, 2, 3]), shadowedSpots: Object.freeze([]),
    near: .1, boundsPadding: 4, projectionPadding: .75, spotVerticalThreshold: .99, clearDepth: 1, refreshIntervals: Object.freeze([1, 2, 6]),
    bias: new Vector4(.0005, .002, .0018, .0075), vsm: new Vector4(.00002, .2, .08, .06), sunFilter: new Vector4(.02, 1, 1, 0),
    pointSettings: Object.freeze([new LocalShadowSettings(.008, .0018, .0075, 3, 1, .22, 1), new LocalShadowSettings(.008, .0018, .0075, 3, 1, .22, 1), new LocalShadowSettings(.008, .0018, .0075, 5, 1, .42, 1)]),
    defaultPoint: new LocalShadowSettings(.008, .0018, .0075, 3, 1, .22, 1), defaultSpot: new LocalShadowSettings(.018, .006, .018, 3, 1, 0, 1),
    faceDirections: Object.freeze([new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)]),
    faceUp: Object.freeze([new Vector3(0, -1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1), new Vector3(0, -1, 0), new Vector3(0, -1, 0)]),
    enabled: "ShadowsEnabled", vsmEnabled: "VsmEnabled", sunMatrix: "SunMatrix", spotMatrices: "SpotMatrices", pointNear: "PointNear",
    pointSlots: "PointSlots", spotSlots: "SpotSlots", biasSettings: "BiasSettings", vsmSettings: "VsmSettings", sunFilterUniform: "SunFilter",
    pointFilter: "PointFilter", pointBias: "PointBias", spotFilter: "SpotFilter", spotBias: "SpotBias", pointTexel: "PointTexel",
    sunMap: "SunMap", pointAtlas: "PointShadowAtlas", pointRects: "PointAtlasRects", spotMap: "SpotMap",
    cascadeMode: "CascadeMode", cascadeMatrices: "CascadeMatrices", cascadeRects: "CascadeRects", cascadeSplits: "CascadeSplits", cascadeViewDepth: "CascadeViewDepth", cascadeFilterScale: "CascadeFilterScale", cascadeBiasScale: "CascadeBiasScale", cloudEnabled: "CloudEnabled",
});
export class SunShadowSettings {
    splits = SHADOW_CONFIG.splits.clone();
    transition = SHADOW_CONFIG.transition;
    bias = SHADOW_CONFIG.bias.clone();
    vsm = SHADOW_CONFIG.vsm.clone();
    filter = SHADOW_CONFIG.sunFilter.clone();
    cascadeFilterScale = Vector3.one;
    cascadeBiasScale = Vector3.one;
    clone() { const v = new SunShadowSettings(); v.splits = this.splits.clone(); v.transition = this.transition; v.bias = this.bias.clone(); v.vsm = this.vsm.clone(); v.filter = this.filter.clone(); v.cascadeFilterScale = this.cascadeFilterScale.clone(); v.cascadeBiasScale = this.cascadeBiasScale.clone(); return v; }
    validate() {
        range(this.splits.x, CAMERA_CONFIG.nearPlane, CAMERA_CONFIG.farPlane, "Cascade split");
        range(this.splits.y, this.splits.x, CAMERA_CONFIG.farPlane, "Cascade split");
        range(this.splits.z, this.splits.y, CAMERA_CONFIG.farPlane, "Cascade split");
        if (this.splits.x <= CAMERA_CONFIG.nearPlane || this.splits.y <= this.splits.x || this.splits.z <= this.splits.y)
            throw new RangeError("Cascade splits must increase.");
        range(this.transition, .001, .5, "Cascade transition");
        bounds(this.bias, new Vector4(0), new Vector4(1));
        bounds(this.vsm, new Vector4(.0000001, 0, 0, 0), new Vector4(1, .999, 1, 1));
        bounds(this.filter, new Vector4(0), new Vector4(1, 8, 8, 1));
        bounds(new Vector4(this.cascadeFilterScale.x, this.cascadeFilterScale.y, this.cascadeFilterScale.z, 0), new Vector4(0), new Vector4(8, 8, 8, 0));
        bounds(new Vector4(this.cascadeBiasScale.x, this.cascadeBiasScale.y, this.cascadeBiasScale.z, 0), new Vector4(0), new Vector4(8, 8, 8, 0));
    }
}
function bounds(value, min, max) { range(value.x, min.x, max.x, "Shadow setting"); range(value.y, min.y, max.y, "Shadow setting"); range(value.z, min.z, max.z, "Shadow setting"); range(value.w, min.w, max.w, "Shadow setting"); }
