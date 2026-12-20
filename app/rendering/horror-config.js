import { Vector3, Vector4 } from "@glooper/framework";
export const HORROR_CONFIG = Object.freeze({
    amount: "Amount", program: "horror", stage: "Stage", rooms: "Rooms", extents: "Extents", fogControls: "FogControls", grade: "Grade", flash: "Flash", flashDirection: "FlashDirection", flashColor: "FlashColor", time: "Time", source: "Source", position: "PositionBuffer", inverseViewProjection: "InverseViewProjection", fogSky: "FogSky", viewportHeight: "ViewportHeight",
    maxDelta: .1, seed: 6901, flickerInterval: .32, flickerResponse: 18, flickerChance: .3, flickerLow: .08, flickerNormal: .7, flickerVariation: .3, flickerMinimum: .6,
    fog: new Vector4(.24, .72, .012, 18), grading: new Vector4(.65, .88, .24, .012), fogTint: new Vector3(.16, .20, .22),
    centers: [new Vector4(-9, 1.4, -4.757, 0), new Vector4(3.1, 1.4, -4.06, 0), new Vector4(-1.5, 1.4, -2.5, 0)], extentsValue: [new Vector4(2.8, 1.4, 2.9, 0), new Vector4(1.3, 1.4, 2.9, 0), new Vector4(3, 1.4, 1.35, 0)],
    dustLimit: 96, dustRate: 10, dustLifeMin: 8, dustLifeMax: 12, dustSizeMin: .012, dustSizeMax: .027, dustTop: 2.65, dustBottom: .2, dustCenter: 1.4, dustVerticalExtent: 1, dustInset: .8, dustSpin: .1, dustFadeIn: .1,
    dustVelocity: new Vector3(.012, .006, -.009), dustVariation: new Vector3(.018, .012, .018), dustColor: new Vector4(.65, .68, .63, .32),
});
export const DUST_CONFIG = Object.freeze({
    seed: 61, step: 1 / 60, maxDelta: .1, catchUp: 4, fadeBoundary: 2, nearFade: .6, softDistance: .6, atlasTile: 64, atlasTiles: 8, atlasPadding: 4,
    floatCount: 16, stride: 64, program: "particle", maskProgram: "particle-mask", view: "View", projection: "Projection", atlas: "Atlas", depth: "SceneDepth", screen: "ScreenSize", far: "FarPlane", controls: "Controls", eye: "Eye", beam: "Beam", beamControls: "BeamControls", waterBand: "WaterBandEnabled", source: "Source", texel: "Texel", spread: "Spread", reactiveBloomPasses: 8,
    randomMultiplier: 1664525, randomIncrement: 1013904223, randomDivisor: 4294967296,
});
