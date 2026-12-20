import { Vector4 } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { range } from "./lighting-config.js";
export const SSR_CONFIG = Object.freeze({ asset: "ssr", parameters: "RaySettings", tuning: "RayTuning", steps: "MaxSteps", march: "MarchSettings", thickness: "ThicknessSettings", fresnelBias: "FresnelBias", ray: new Vector4(12, .04, .06, .6), composite: new Vector4(8, 96 / 255, .08, .001), defaultMarch: new Vector4(.8, 1.35, 3, 0), defaultThickness: new Vector4(.04, .12, .0025, .004), stepCount: 64 });
export class SsrSettings {
    ray = SSR_CONFIG.ray.clone();
    composite = SSR_CONFIG.composite.clone();
    march = SSR_CONFIG.defaultMarch.clone();
    thickness = SSR_CONFIG.defaultThickness.clone();
    steps = SSR_CONFIG.stepCount;
    fresnelBias = 0;
    clone() { const r = Object.assign(new SsrSettings(), this); r.ray = this.ray.clone(); r.composite = this.composite.clone(); r.march = this.march.clone(); r.thickness = this.thickness.clone(); return r; }
    validate() {
        range(this.steps, 1, 128, "SSR steps");
        if (!Number.isInteger(this.steps) || !Number.isInteger(this.march.z))
            throw new RangeError("SSR step counts must be integers.");
        range(this.ray.x, .00001, CAMERA_CONFIG.farPlane, "SSR length");
        range(this.ray.y, .00001, 100, "SSR step");
        range(this.ray.z, .00001, 100, "SSR thickness");
        range(this.ray.w, .00001, 1, "SSR roughness");
        range(this.composite.x, .00001, 100, "SSR edge");
        range(this.composite.y, 0, 1, "SSR strength");
        range(this.composite.z, 0, 1, "SSR fade");
        range(this.composite.w, 0, 1, "SSR epsilon");
        range(this.march.x, .00001, 10, "SSR stride");
        range(this.march.y, this.march.x, 10, "SSR stride");
        range(this.march.z, 0, 8, "SSR refinements");
        range(this.march.w, 0, 1, "SSR jitter");
        range(this.thickness.x, .00001, 10, "SSR thickness");
        range(this.thickness.y, this.thickness.x, 10, "SSR thickness");
        range(this.thickness.z, 0, 1, "SSR thickness");
        range(this.thickness.w, 0, 1, "SSR thickness");
        range(this.fresnelBias, 0, 1, "SSR Fresnel");
    }
}
