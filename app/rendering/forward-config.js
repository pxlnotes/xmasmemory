export const FORWARD_CONFIG = Object.freeze({
    sceneColor: "OpaqueScene", sceneDepth: "OpaqueDepth", viewportSize: "ViewportSize", tint: "MaterialTint", opacity: "Opacity", reflection: "ReflectionStrength", refraction: "RefractionScale",
    refractionScale: .015, sceneSlot: 5, depthSlot: 6, emissiveSlot: 10, emissiveMap: "EmissiveMap", waterBandEnabled: "WaterBandEnabled", cloudReceiver: "CloudReceiverStrength",
    materialSamplers: Object.freeze(["AlbedoMap", "NormalMap", "RoughnessMap", "MetallicMap", "MaskMap"]), source: "Source",
});
