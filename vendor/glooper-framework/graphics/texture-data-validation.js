import { SurfaceFormat } from "./surface-format.js";
import { CubeMapFace } from "./cube-map-face.js";
export function validateSurfaceFormat(format) {
    if (!Number.isInteger(format) || typeof SurfaceFormat[format] !== "string") {
        throw new RangeError("Invalid surface format.");
    }
}
export function validateCubeFace(face) {
    if (!Number.isInteger(face) || typeof CubeMapFace[face] !== "string") {
        throw new RangeError("Invalid cube map face.");
    }
}
export function textureLevelCount(width, height, mipMap) {
    return mipMap ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
}
export function validateTextureSize(width, height, limit) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 ||
        width > 2147483647 || height > 2147483647 || (limit > 0 && (width > limit || height > limit))) {
        throw new RangeError("Texture dimensions exceed the supported range.");
    }
}
export function validateMipLevel(level, count) {
    if (!Number.isInteger(level) || level < 0 || level >= count)
        throw new RangeError("Invalid mip level.");
}
export function validateTextureData(format, width, height, level, levelCount, data) {
    validateSurfaceFormat(format);
    validateMipLevel(level, levelCount);
    let channels = 4;
    switch (format) {
        case SurfaceFormat.color:
        case SurfaceFormat.colorSRgb:
            if (!(data instanceof Uint8Array))
                throw new TypeError("Color requires Uint8Array RGBA data.");
            break;
        case SurfaceFormat.halfVector2:
        case SurfaceFormat.halfVector4:
            if (!(data instanceof Uint16Array))
                throw new TypeError("Half formats require Uint16Array binary16 data.");
            channels = format === SurfaceFormat.halfVector2 ? 2 : 4;
            break;
        default:
            if (!(data instanceof Float32Array))
                throw new TypeError("Float formats require Float32Array data.");
            channels = format === SurfaceFormat.single ? 1 : format === SurfaceFormat.rg32Float ? 2 : 4;
            break;
    }
    const expected = Math.max(1, Math.floor(width / 2 ** level)) *
        Math.max(1, Math.floor(height / 2 ** level)) * channels;
    if (expected > 2147483647 || data.length !== expected) {
        throw new RangeError(`Expected ${expected} texture components for the complete mip level.`);
    }
}
