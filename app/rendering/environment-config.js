import { Vector2, Vector3 } from "@glooper/framework";
import { INTERIOR_CONFIG as INTERIOR } from "../scene/interior/interior-config.js";
import { range } from "./lighting-config.js";
export var ProbeUpdatePolicy;
(function (ProbeUpdatePolicy) {
    ProbeUpdatePolicy[ProbeUpdatePolicy["manual"] = 0] = "manual";
    ProbeUpdatePolicy[ProbeUpdatePolicy["interval"] = 1] = "interval";
})(ProbeUpdatePolicy || (ProbeUpdatePolicy = {}));
export const ENVIRONMENT_CONFIG = Object.freeze({
    probeInterval: .5, skySize: 512, probeSize: 256, diffuseSize: 32, brdfSize: 256, requiredTextureSlots: 16,
    diffuseSlot: 13, specularSlot: 14, brdfSlot: 15, globalDiffuseSlot: 11, globalSpecularSlot: 12, skySlot: 1, skyCloudSlot: 2, filterSlot: 0,
    positions: INTERIOR.probePositions, bounds: INTERIOR.probeBounds, intensities: new Vector2(.16 * .58, .50 * .78), options: new Vector2(1, 1),
    faces: Object.freeze(["Textures/Skybox/positiveX", "Textures/Skybox/negativeX", "Textures/Skybox/positiveY", "Textures/Skybox/negativeY", "Textures/Skybox/positiveZ", "Textures/Skybox/negativeZ"]),
    neutral: new Uint8Array([255, 255, 255, 255]), backgroundIntensity: 1,
    source: "Source", skyCube: "SkyCube", skyCloudMap: "SunMap", inverseViewProjection: "InverseViewProjection", inputCube: "InputCube", face: "Face", roughness: "Roughness", diffuseMode: "DiffuseMode",
    enabled: "IblEnabled", diffuseMap: "DiffuseIbl", specularMap: "SpecularIbl", brdfMap: "BrdfMap", probePosition: "ProbePosition", probeExtents: "ProbeExtents", strength: "IblStrength", maxMip: "IblMaxMip", globalDiffuseMap: "GlobalDiffuseIbl", globalSpecularMap: "GlobalSpecularIbl", probeSettings: "ProbeSettings",
    skyMode: "SkyMode", skyParameters: "SkyParameters", skyZenith: "SkyZenith", skyHorizon: "SkyHorizon", skyGround: "SkyGround", cloudEnabled: "CloudEnabled", cameraPosition: "CameraPosition", depth: "DepthBuffer", filterShader: "cube-filter", brdfShader: "brdf-integration",
});
export class SkySettings {
    generated = true;
    intensity = INTERIOR.ambientIntensity;
    rotation = 0;
    lod = 0;
    horizonFog = 0;
    zenith = INTERIOR.ambientColor.clone();
    horizon = INTERIOR.ambientColor.clone();
    ground = INTERIOR.ambientColor.clone();
    clone() { const result = Object.assign(new SkySettings(), this); result.zenith = this.zenith.clone(); result.horizon = this.horizon.clone(); result.ground = this.ground.clone(); return result; }
    validate() {
        range(this.intensity, 0, 16, "Sky intensity");
        if (!Number.isFinite(this.rotation))
            throw new RangeError("Invalid sky rotation.");
        range(this.lod, 0, 16, "Sky LOD");
        range(this.horizonFog, 0, 1, "Sky horizon fog");
        color(this.zenith);
        color(this.horizon);
        color(this.ground);
    }
}
function color(value) { range(value.x, 0, 16, "Sky color"); range(value.y, 0, 16, "Sky color"); range(value.z, 0, 16, "Sky color"); }
