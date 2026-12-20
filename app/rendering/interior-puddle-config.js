import { Vector2, Vector3, Vector4 } from "@glooper/framework";
export const PUDDLE_CONFIG = Object.freeze({
    center: new Vector2(-9.1, -2.85), size: new Vector2(2.4, 2.5), floorOffset: .003, floorMin: -1, floorMax: 1, geometryEpsilon: .00001, floorTolerance: .1, maskFloorTolerance: .05, maskSize: 256, radius: .82, shapeA: .055, shapeB: .045, frequencyA: 3, frequencyB: 7, edge: .2, cullMargin: .08,
    wave: new Vector4(0, .12, 2, 1), tint: new Vector3(0), optics: new Vector4(.045, .15, .025, .06), surface: new Vector2(.64, .3), maxDelta: .1, normalY: -1,
    textures: ["Textures/Water/water_normal_0", "Textures/Water/water_normal_1"],
    dataProgram: "water-data", bandProgram: "water-band", postProgram: "water-post", source: "Source", view: "View", projection: "Projection", cameraPosition: "CameraPosition", far: "FarPlane", time: "WaterTime", waveName: "WaterWave", oceanBounds: "WaterOceanBounds", oceanBed: "WaterOceanBed", oceanShape: "WaterOceanShape", oceanLevel: "WaterOceanLevel",
    bed: new Vector4(-.35, 8, -22, 140), coast: new Vector4(1.44, 14, 1, .336), seaLevel: -3,
    layerCount: "LayerCount", layers: ["Layer0", "Layer1", "Layer2", "Layer3", "Layer4", "Layer5", "Layer6", "Layer7"], previousBand: "PreviousBand", bandFirst: "BandFirst", postMode: "PostMode", inverseView: "InverseView", inverseProjection: "InverseProjection",
    samplers: ["WaterNormal0", "WaterNormal1", "WaterFoam", "OpaquePosition", "WaterMask", "OpaqueScene", "OpaqueDepth"], normalSign: "WaterNormalY", opticsName: "WaterOptics", switches: "WaterSwitches", tintName: "WaterTint", surfaceName: "WaterPuddleSurface", sizeName: "ViewportSize", surfaceId: "WaterSurfaceId", blendMode: "WaterBlendMode", rippleSurface: "WaterRippleSurface", rippleCount: "WaterRippleCount", ripples: "WaterRipples", rippleControls: "WaterRippleControls", foamParts: "WaterFoamParts", right: "WaterViewRight", up: "WaterViewUp", rippleDefaults: new Vector4(2.2, 2.5, .26, .15), maximumRipples: 32,
});
