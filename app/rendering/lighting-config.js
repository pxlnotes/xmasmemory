import { Key, Vector2, Vector3, Vector4 } from "@glooper/framework";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
export const LIGHTING_CONFIG = Object.freeze({
    maximumDirectional: 6, maximumPoint: 32, maximumSpot: 32, minimumRadius: .01, maximumRadius: 100000, maximumIntensity: 65504, maximumContribution: 16,
    minimumSpotAngle: .001, maximumSpotAngle: 1.56, directionEpsilon: .000001,
    directionContribution: "DirectionContribution", pointContribution: "PointContribution", spotContribution: "SpotContribution",
    styleEnabled: "StyleEnabled", diffuseStyle: "DiffuseStyle", diffuseLow: "DiffuseLow", diffuseMiddle: "DiffuseMiddle", diffuseHigh: "DiffuseHigh",
    specularStyle: "SpecularStyle", specularTint: "SpecularTint", rimStyle: "RimStyle", rimColor: "RimColor", environmentStyle: "EnvironmentStyle",
    cameraPosition: "CameraPosition", directionCount: "DirectionCount", pointCount: "PointCount", spotCount: "SpotCount",
    directionData: "DirectionData", directionColor: "DirectionColor", pointData: "PointData", pointColor: "PointColor", spotData: "SpotData", spotColor: "SpotColor", spotDirection: "SpotDirection", spotCone: "SpotCone",
    gBufferSamplers: Object.freeze(["AlbedoBuffer", "NormalBuffer", "PositionBuffer", "EmissiveBuffer", "DepthBuffer", "GlowBuffer"]),
    diffuse: Object.freeze(new Vector4(.25, .65, .05, 0)), low: Object.freeze(new Vector3(.2)), middle: Object.freeze(new Vector3(.6)), high: Object.freeze(Vector3.one),
    specular: Object.freeze(new Vector4(.75, .05, 1, 0)), specularTintValue: Object.freeze(Vector3.one), rim: Object.freeze(new Vector4(.5, .1, 2, 0)), rimColorValue: Object.freeze(Vector3.one), environment: Object.freeze(new Vector2(0, 1)),
});
export const FLASHLIGHT_CONFIG = Object.freeze({ slot: 1, key: Key.f, initiallyEnabled: false, forwardOffset: .18, verticalOffset: -.10,
    range: INTERIOR_CONFIG.flashlightRange, intensity: INTERIOR_CONFIG.flashlightIntensity, innerAngle: 14 * Math.PI / 180, outerAngle: 30 * Math.PI / 180,
    color: Object.freeze(new Vector3(1, .94, .78)) });
export function range(value, minimum, maximum, name) {
    if (!Number.isFinite(value) || value < minimum || value > maximum)
        throw new RangeError(`${name} must be in [${minimum}, ${maximum}].`);
}
export class StylizedLightingSettings {
    enabled = false;
    diffuse = LIGHTING_CONFIG.diffuse.clone();
    low = LIGHTING_CONFIG.low.clone();
    middle = LIGHTING_CONFIG.middle.clone();
    high = LIGHTING_CONFIG.high.clone();
    specular = LIGHTING_CONFIG.specular.clone();
    specularTint = LIGHTING_CONFIG.specularTintValue.clone();
    rim = LIGHTING_CONFIG.rim.clone();
    rimColor = LIGHTING_CONFIG.rimColorValue.clone();
    environment = LIGHTING_CONFIG.environment.clone();
    validate() {
        range(this.diffuse.x, 0, 1, "Diffuse low");
        range(this.diffuse.y, this.diffuse.x, 1, "Diffuse high");
        if (this.diffuse.y === this.diffuse.x)
            throw new RangeError("Diffuse interval must be nonempty.");
        range(this.diffuse.z, .00001, 1, "Diffuse softness");
        range(this.diffuse.w, 0, 1, "Diffuse blend");
        range(this.specular.x, 0, 1, "Specular threshold");
        range(this.specular.y, .00001, 1, "Specular softness");
        range(this.specular.z, 0, 16, "Specular intensity");
        range(this.specular.w, 0, 1, "Specular blend");
        range(this.rim.x, 0, 1, "Rim threshold");
        range(this.rim.y, .00001, 1, "Rim softness");
        range(this.rim.z, .00001, 16, "Rim power");
        range(this.rim.w, 0, 16, "Rim intensity");
        const colors = [this.low, this.middle, this.high, this.specularTint, this.rimColor];
        for (let i = 0; i < colors.length; i += 1) {
            const c = colors[i];
            range(c.x, 0, 16, "Color");
            range(c.y, 0, 16, "Color");
            range(c.z, 0, 16, "Color");
        }
        range(this.environment.x, 0, 1, "Environment flattening");
        range(this.environment.y, 0, 16, "Environment intensity");
    }
}
