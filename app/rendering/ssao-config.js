import { Vector4 } from "@glooper/framework";
import { range } from "./lighting-config.js";
export const SSAO_CONFIG = Object.freeze({
    shader: "ssao", blurShader: "ssao-blur", kernel: "Kernel", settings: "Settings", sampling: "Sampling", blurRadius: "BlurRadius", step: "BlurStep", occlusion: "Occlusion",
    source: "Source", view: "View", projection: "Projection", farPlane: "FarPlane", position: "PositionBuffer", normal: "NormalBuffer", depth: "DepthBuffer",
    kernelSize: 16, slot: 6, seed: 56, minimumScale: .12, sampleScale: 1, noiseScale: 4, defaultBlurRadius: 2, positiveHemisphere: .001,
    parameters: new Vector4(.25, .008, .5, 1.2), neutral: new Uint8Array([255, 255, 255, 255]),
    randomMultiplier: 1664525, randomIncrement: 1013904223, randomDivisor: 4294967296,
});
export class SsaoSettings {
    kernelSize = SSAO_CONFIG.kernelSize;
    minimumScale = SSAO_CONFIG.minimumScale;
    parameters = SSAO_CONFIG.parameters.clone();
    sampleScale = SSAO_CONFIG.sampleScale;
    noiseScale = SSAO_CONFIG.noiseScale;
    blurRadius = SSAO_CONFIG.defaultBlurRadius;
    clone() { const result = Object.assign(new SsaoSettings(), this); result.parameters = this.parameters.clone(); return result; }
    validate() {
        range(this.kernelSize, 1, 16, "AO kernel");
        range(this.minimumScale, .00001, 1, "AO minimum scale");
        range(this.parameters.x, .00001, 100, "AO radius");
        range(this.parameters.y, 0, 100, "AO bias");
        range(this.parameters.z, 0, 100, "AO range");
        range(this.parameters.w, .00001, 10, "AO power");
        range(this.sampleScale, .00001, 10, "AO sample scale");
        range(this.noiseScale, 1, 1024, "AO noise scale");
        range(this.blurRadius, 0, 4, "AO blur radius");
        if (!Number.isInteger(this.kernelSize) || !Number.isInteger(this.blurRadius))
            throw new RangeError("AO kernel and blur radius must be integers.");
    }
}
