export const TEXTURE_LOADER_CONFIG = Object.freeze({
    maximumHeaderCacheEntries: 4,
    maximumHeaderCacheFileBytes: 16777216,
    supportedExtensions: Object.freeze([
        ".png", ".jpg", ".jpeg", ".bmp", ".tga", ".gif", ".tif", ".tiff",
    ]),
    tgaExtension: ".tga",
    tgaHeaderSize: 18,
    tgaUncompressedTrueColorType: 2,
    tgaRleTrueColorType: 10,
    tgaTopOriginMask: 0x20,
    tgaRightOriginMask: 0x10,
    rgbaComponentCount: 4,
    opaqueAlpha: 255,
});
