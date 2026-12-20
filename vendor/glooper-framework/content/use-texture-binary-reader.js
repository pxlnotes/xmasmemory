import { USE_TEXTURE_BINARY_CONFIG as CONFIG } from "./use-texture-binary-config.js";
/** Mirrors UseTextureBinaryImporter.ReadBinary; row decoding belongs to the platform. */
export class UseTextureBinaryReader {
    static extension = CONFIG.extension;
    constructor() { }
    static read(data, sourcePath) {
        if (sourcePath.trim().length === 0)
            throw new Error("USE texture source path is required.");
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        if (bytes.byteLength < CONFIG.headerBytes) {
            throw UseTextureBinaryReader.error(sourcePath, "Truncated header.");
        }
        // Unlike USEMESHBIN, the signature has no length prefix.
        for (let i = 0; i < CONFIG.magic.length; i += 1) {
            if (bytes[i] !== CONFIG.magic.charCodeAt(i)) {
                throw UseTextureBinaryReader.error(sourcePath, "Invalid USETEXTURE signature.");
            }
        }
        const view = new DataView(bytes.buffer, bytes.byteOffset, CONFIG.headerBytes);
        const version = view.getUint32(10, true);
        if (version !== CONFIG.formatVersion) {
            throw UseTextureBinaryReader.error(sourcePath, `Unsupported version ${version}.`);
        }
        const width = view.getUint32(14, true), height = view.getUint32(18, true);
        const channels = view.getUint8(22), bits = view.getUint8(23);
        if ((channels !== 1 && channels !== 3 && channels !== 4) ||
            (bits !== 8 && bits !== 16) || (bits === 16 && channels !== 4)) {
            throw UseTextureBinaryReader.error(sourcePath, "Expected Gray8, RGB8, RGBA8 or RGBA16.");
        }
        // Include the filter byte per row. Divide before multiplying untrusted dimensions.
        const stride = 1 + width * channels * (bits / 8);
        if (width === 0 || height === 0 || stride > Math.floor(CONFIG.maximumBytes / height) ||
            width > Math.floor(CONFIG.maximumBytes / 4 / height)) {
            throw UseTextureBinaryReader.error(sourcePath, "Invalid or oversized texture dimensions.");
        }
        const length = view.getUint32(24, true);
        if (length < CONFIG.minimumCompressedBytes || length > CONFIG.maximumBytes ||
            length !== bytes.byteLength - CONFIG.headerBytes) {
            throw UseTextureBinaryReader.error(sourcePath, "Invalid compressed data length.");
        }
        return { width, height, channels, bits, compressed: bytes.subarray(CONFIG.headerBytes) };
    }
    static error(path, message) {
        return new Error(`Invalid USE texture '${path}': ${message}`);
    }
}
