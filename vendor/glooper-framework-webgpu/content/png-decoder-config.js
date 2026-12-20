export const PNG_DECODER_CONFIG = Object.freeze({
    extension: ".png", signature: Object.freeze([137, 80, 78, 71, 13, 10, 26, 10]),
    header: "IHDR", data: "IDAT", end: "IEND", palette: "PLTE", transparency: "tRNS",
    headerLength: 13, chunkOverhead: 12, crcPolynomial: 0xedb88320, maximumBytes: 2147483647,
    srgbThreshold: 0.04045, srgbDivisor: 12.92, srgbOffset: 0.055, srgbScale: 1.055, srgbExponent: 2.4,
});
