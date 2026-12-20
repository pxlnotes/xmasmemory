import { Blend, BlendFunction, BlendState, CompareFunction, CullMode, DepthStencilState, RasterizerState, SamplerState, TextureAddressMode, TextureFilter } from "@glooper/framework";
const factors = ["zero", "one", "src", "one-minus-src", "src-alpha",
    "one-minus-src-alpha", "dst", "one-minus-dst", "dst-alpha", "one-minus-dst-alpha", "src-alpha-saturated"];
const operations = ["add", "subtract", "reverse-subtract", "min", "max"];
const compares = ["always", "never", "less", "less-equal", "equal", "greater-equal", "greater", "not-equal"];
const filters = [
    ["nearest", "nearest", "nearest"], ["linear", "linear", "linear"],
    ["linear", "nearest", "nearest"], ["linear", "nearest", "linear"],
    ["nearest", "linear", "nearest"], ["nearest", "linear", "linear"],
    ["linear", "linear", "nearest"], ["nearest", "nearest", "linear"],
];
/** Preserve the original boolean blend API's alpha equation (not the nonPremultiplied preset). */
function legacyAlpha() {
    const state = new BlendState();
    state.colorSourceBlend = Blend.sourceAlpha;
    state.colorDestinationBlend = Blend.inverseSourceAlpha;
    state.alphaDestinationBlend = Blend.inverseSourceAlpha;
    state.freeze();
    return state;
}
export const WEBGPU_LEGACY_ALPHA_BLEND = legacyAlpha();
export function webGpuBlendIsOpaque(state) {
    return state.colorSourceBlend === Blend.one && state.colorDestinationBlend === Blend.zero &&
        state.alphaSourceBlend === Blend.one && state.alphaDestinationBlend === Blend.zero &&
        state.colorBlendFunction === BlendFunction.add && state.alphaBlendFunction === BlendFunction.add;
}
export function webGpuBlendState(state) {
    if (webGpuBlendIsOpaque(state))
        return undefined;
    return { color: blendComponent(state.colorSourceBlend, state.colorDestinationBlend, state.colorBlendFunction),
        alpha: blendComponent(state.alphaSourceBlend, state.alphaDestinationBlend, state.alphaBlendFunction) };
}
function blendComponent(source, destination, operation) {
    const extremum = operation === BlendFunction.min || operation === BlendFunction.max;
    return { srcFactor: extremum ? "one" : factors[source], dstFactor: extremum ? "one" : factors[destination], operation: operations[operation] };
}
export function webGpuDepthState(depth, raster, format) {
    return { format, depthWriteEnabled: depth.depthBufferEnable && depth.depthBufferWriteEnable,
        depthCompare: compares[depth.depthBufferEnable ? depth.depthBufferFunction : CompareFunction.always],
        depthBias: raster.depthBiasEnable ? Math.round(raster.depthBias) : 0,
        depthBiasSlopeScale: raster.depthBiasEnable ? raster.slopeScaleDepthBias : 0 };
}
export function webGpuCullMode(state) {
    return state.cullMode === CullMode.none ? "none" : state.cullMode === CullMode.cullClockwiseFace ? "back" : "front";
}
export function webGpuRenderStateKey(blend, depth, raster) {
    return `${blend.colorSourceBlend},${blend.colorDestinationBlend},${blend.colorBlendFunction},` +
        `${blend.alphaSourceBlend},${blend.alphaDestinationBlend},${blend.alphaBlendFunction},${blend.colorWriteChannels}|` +
        `${depth.depthBufferEnable},${depth.depthBufferWriteEnable},${depth.depthBufferFunction}|` +
        `${raster.cullMode},${raster.depthBiasEnable},${raster.depthBias},${raster.slopeScaleDepthBias}`;
}
export class WebGpuSamplerCache {
    device;
    cache = new Map();
    constructor(device) {
        this.device = device;
    }
    get(state, sampleType) {
        state.validate();
        // WebGPU has no fixed-function LOD bias. Do not silently drop a requested bias.
        if (state.mipMapLevelOfDetailBias !== 0)
            throw new Error("WebGPU sampler LOD bias requires explicit shader sampling; nonzero fixed-function bias is unsupported.");
        if (state.minLod < 0)
            throw new RangeError("WebGPU sampler minimum LOD must be nonnegative.");
        const filter = filters[state.filter];
        if (sampleType !== "float" && state.filter !== TextureFilter.point)
            throw new Error("Unfilterable/depth bindings require a point sampler.");
        const key = `${state.filter}:${state.addressU}:${state.addressV}:${state.addressW}:${state.minLod}:${state.maxLod}`;
        let sampler = this.cache.get(key);
        if (sampler === undefined) {
            sampler = this.device.createSampler({ minFilter: filter[0], magFilter: filter[1], mipmapFilter: filter[2],
                addressModeU: address(state.addressU), addressModeV: address(state.addressV), addressModeW: address(state.addressW),
                lodMinClamp: state.minLod, lodMaxClamp: state.maxLod });
            this.cache.set(key, sampler);
        }
        return sampler;
    }
    clear() { this.cache.clear(); }
}
function address(mode) { return mode === TextureAddressMode.wrap ? "repeat" : "clamp-to-edge"; }
