import { SurfaceFormat, SurfaceFormatUsage } from "@glooper/framework";
const formats = Object.freeze([
    Object.freeze({ format: "rgba8unorm", bytesPerPixel: 4, components: 4, float32: false, srgb: false }),
    Object.freeze({ format: "rg32float", bytesPerPixel: 8, components: 2, float32: true, srgb: false }),
    Object.freeze({ format: "r32float", bytesPerPixel: 4, components: 1, float32: true, srgb: false }),
    Object.freeze({ format: "rgba32float", bytesPerPixel: 16, components: 4, float32: true, srgb: false }),
    Object.freeze({ format: "rg16float", bytesPerPixel: 4, components: 2, float32: false, srgb: false }),
    Object.freeze({ format: "rgba16float", bytesPerPixel: 8, components: 4, float32: false, srgb: false }),
    Object.freeze({ format: "rgba8unorm-srgb", bytesPerPixel: 4, components: 4, float32: false, srgb: true }),
]);
export function getWebGpuSurfaceFormat(format) {
    const result = formats[format];
    if (!Number.isInteger(format) || result === undefined)
        throw new RangeError("Unsupported surface format.");
    return result;
}
export function webGpuSupportsSurfaceUsage(device, format, usage) {
    const known = SurfaceFormatUsage.texture | SurfaceFormatUsage.renderTarget | SurfaceFormatUsage.filter | SurfaceFormatUsage.blend;
    if (!Number.isInteger(format) || formats[format] === undefined || !Number.isInteger(usage) || usage === 0 || (usage & ~known) !== 0)
        return false;
    const entry = formats[format];
    if (entry.float32 && (usage & SurfaceFormatUsage.filter) !== 0 && !device.features.has("float32-filterable"))
        return false;
    if (entry.float32 && (usage & SurfaceFormatUsage.blend) !== 0 && !device.features.has("float32-blendable"))
        return false;
    return true;
}
