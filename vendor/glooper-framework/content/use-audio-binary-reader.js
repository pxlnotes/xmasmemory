import { USE_AUDIO_BINARY_CONFIG as CONFIG } from "./use-audio-binary-config.js";
export class UseAudioBinaryReader {
    static extension = CONFIG.extension;
    constructor() { }
    static read(data, sourcePath) {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        if (bytes.byteLength < CONFIG.headerBytes)
            throw new Error(`Truncated USE audio header: ${sourcePath}`);
        for (let i = 0; i < CONFIG.magic.length; i++) {
            if (bytes[i] !== CONFIG.magic.charCodeAt(i))
                throw new Error(`Invalid USEAUDIO signature: ${sourcePath}`);
        }
        const header = new DataView(bytes.buffer, bytes.byteOffset, CONFIG.headerBytes);
        if (header.getUint16(8, true) !== CONFIG.version || header.getUint16(10, true) !== CONFIG.encoding ||
            header.getUint32(12, true) !== CONFIG.sampleRate || header.getUint16(16, true) !== CONFIG.channels ||
            header.getUint16(18, true) !== CONFIG.bitsPerSample) {
            throw new Error(`Unsupported USE audio format: ${sourcePath}`);
        }
        const length = header.getUint32(20, true);
        if (!length || length % CONFIG.frameBytes !== 0 || length !== bytes.byteLength - CONFIG.headerBytes) {
            throw new Error(`Invalid USE audio PCM length: ${sourcePath}`);
        }
        return {
            sampleRate: CONFIG.sampleRate, channels: CONFIG.channels, frameCount: length / CONFIG.frameBytes,
            pcm: new DataView(bytes.buffer, bytes.byteOffset + CONFIG.headerBytes, length),
        };
    }
}
