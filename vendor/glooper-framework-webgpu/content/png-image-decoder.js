import { UseTextureBinaryReader } from "@glooper/framework";
import { PNG_DECODER_CONFIG as CONFIG } from "./png-decoder-config.js";
const crcTable = createCrcTable();
/** Explicit RGBA8 output for loading screens before a graphics device exists. */
export async function decodeUseTextureRgba8(bytes, sourcePath, signal) {
    signal?.throwIfAborted();
    const data = UseTextureBinaryReader.read(bytes, sourcePath);
    const { width, height, pixels } = await PngImageDecoder.decodeUseTexture(data, undefined, false, signal);
    signal?.throwIfAborted();
    if (pixels instanceof Uint8Array)
        return { width, height, pixels };
    // Only this explicit display request converts normalized 16-bit samples to bytes.
    const rgba = new Uint8Array(pixels.length);
    for (let i = 0; i < pixels.length; i += 1)
        rgba[i] = Math.round(pixels[i] * 255);
    return { width, height, pixels: rgba };
}
/** Native PNG row reconstruction and 16-bit normalization, without canvas or alpha premultiplication. */
export class PngImageDecoder {
    static getDimensions(bytes) { return readHeader(bytes, true); }
    static async decode(bytes, maximumDimension, srgb, signal) {
        signal?.throwIfAborted();
        if (!Number.isInteger(maximumDimension) || maximumDimension <= 0)
            throw new RangeError("Invalid image dimension limit.");
        const header = readHeader(bytes), parts = [], view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let offset = 33, seenData = false, closedData = false, ended = false;
        let palette, transparency;
        while (offset < bytes.length) {
            signal?.throwIfAborted();
            if (offset + CONFIG.chunkOverhead > bytes.length)
                throw new Error("Truncated PNG chunk.");
            const length = view.getUint32(offset), end = offset + length + CONFIG.chunkOverhead;
            if (length > CONFIG.maximumBytes || end > bytes.length)
                throw new Error("PNG chunk exceeds the file bounds.");
            const type = chunkType(bytes, offset + 4), start = offset + 8;
            verifyCrc(bytes, offset + 4, length + 4, view.getUint32(start + length));
            if (type === CONFIG.data) {
                if (closedData || header.color === 3 && palette === undefined)
                    throw new Error("Invalid PNG IDAT sequence.");
                seenData = true;
                parts.push(bytes.slice(start, start + length).buffer);
            }
            else {
                if (seenData)
                    closedData = true;
                if (type === CONFIG.end) {
                    if (length !== 0 || !seenData || end !== bytes.length)
                        throw new Error("Invalid PNG IEND.");
                    ended = true;
                    break;
                }
                else if (type === CONFIG.palette) {
                    if (seenData || palette !== undefined || transparency !== undefined || length === 0 || length > 768 || length % 3 !== 0 || header.color === 0 || header.color === 4)
                        throw new Error("Invalid PNG palette.");
                    palette = bytes.slice(start, start + length);
                    if (header.color === 3 && palette.length / 3 > 2 ** header.bits)
                        throw new Error("PNG palette exceeds the bit depth.");
                }
                else if (type === CONFIG.transparency) {
                    if (seenData || transparency !== undefined || header.color === 4 || header.color === 6 ||
                        header.color === 0 && length !== 2 || header.color === 2 && length !== 6 ||
                        header.color === 3 && (palette === undefined || length === 0 || length > palette.length / 3))
                        throw new Error("Invalid PNG transparency.");
                    transparency = bytes.slice(start, start + length);
                }
                else if ((bytes[offset + 4] & 32) === 0)
                    throw new Error("Unsupported critical PNG chunk: " + type);
            }
            offset = end;
        }
        if (!ended)
            throw new Error("Missing PNG IEND.");
        const divisor = 2 ** header.bits - 1;
        if (transparency !== undefined && header.color !== 3) {
            for (let i = 0; i < transparency.length; i += 2)
                if (read16(transparency, i) > divisor)
                    throw new Error("PNG transparency exceeds its bit depth.");
        }
        return PngImageDecoder.decodeRows(header, parts, maximumDimension, srgb, signal, palette, transparency);
    }
    /** V1 stores the original filtered scanlines without the PNG chunk wrappers. */
    static async decodeUseTexture(data, maximumDimension, srgb, signal) {
        signal?.throwIfAborted();
        const { width, height, bits, channels } = data;
        const limit = maximumDimension ?? Math.max(width, height);
        if (!Number.isInteger(limit) || limit <= 0)
            throw new RangeError("Invalid image dimension limit.");
        const color = channels === 1 ? 0 : channels === 3 ? 2 : 6;
        // Pass the bounded view, not its backing buffer (which includes the USE header).
        return PngImageDecoder.decodeRows({ width, height, bits, channels, color }, [data.compressed], limit, srgb, signal);
    }
    static async decodeRows(header, parts, maximumDimension, srgb, signal, palette, transparency) {
        const divisor = 2 ** header.bits - 1;
        const scale = Math.min(1, maximumDimension / Math.max(header.width, header.height));
        const width = Math.max(1, Math.floor(header.width * scale)), height = Math.max(1, Math.floor(header.height * scale));
        const count = width * height * 4, stride = Math.ceil(header.width * header.channels * header.bits / 8);
        if (!Number.isSafeInteger(count) || count * (header.bits === 16 ? 4 : 1) > CONFIG.maximumBytes || stride > CONFIG.maximumBytes)
            throw new RangeError("PNG exceeds the supported allocation size.");
        const pixels = header.bits === 16 ? new Float32Array(count) : new Uint8Array(count);
        const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("deflate"));
        const reader = new PngStreamReader(stream.getReader(), signal);
        let row = new Uint8Array(stride), previous = new Uint8Array(stride), targetY = 0;
        const filterByte = new Uint8Array(1), filterBytes = Math.max(1, Math.ceil(header.channels * header.bits / 8));
        try {
            for (let y = 0; y < header.height; y += 1) {
                await reader.readExactly(filterByte);
                await reader.readExactly(row);
                restoreRow(row, previous, filterBytes, filterByte[0]);
                if (targetY < height && y === Math.floor(targetY * header.height / height)) {
                    for (let x = 0; x < width; x += 1) {
                        const sx = Math.floor(x * header.width / width), component = sx * header.channels;
                        let r = sample(row, component, header.bits), g = r, b = r, a = divisor;
                        if (header.color === 2 || header.color === 6) {
                            g = sample(row, component + 1, header.bits);
                            b = sample(row, component + 2, header.bits);
                        }
                        if (header.color === 4 || header.color === 6)
                            a = sample(row, component + header.channels - 1, header.bits);
                        else if (header.color === 3) {
                            const p = r;
                            if (palette === undefined || p * 3 + 2 >= palette.length)
                                throw new Error("PNG palette index is out of bounds.");
                            r = palette[p * 3];
                            g = palette[p * 3 + 1];
                            b = palette[p * 3 + 2];
                            a = transparency?.[p] ?? 255;
                        }
                        else if (transparency !== undefined && r === read16(transparency, 0) &&
                            (header.color === 0 || g === read16(transparency, 2) && b === read16(transparency, 4)))
                            a = 0;
                        const destination = (targetY * width + x) * 4;
                        if (pixels instanceof Float32Array) {
                            pixels[destination] = colorSample(r / divisor, srgb);
                            pixels[destination + 1] = colorSample(g / divisor, srgb);
                            pixels[destination + 2] = colorSample(b / divisor, srgb);
                            pixels[destination + 3] = a / divisor;
                        }
                        else {
                            const mul = header.color === 3 ? 1 : 255 / divisor;
                            pixels[destination] = Math.round(r * mul);
                            pixels[destination + 1] = Math.round(g * mul);
                            pixels[destination + 2] = Math.round(b * mul);
                            pixels[destination + 3] = Math.round(a * mul);
                        }
                    }
                    targetY += 1;
                }
                const swap = previous;
                previous = row;
                row = swap;
            }
            await reader.requireEnd();
        }
        finally {
            await reader.dispose();
        }
        return { width, height, pixels };
    }
}
function readHeader(bytes, dimensionsOnly = false) {
    if (bytes.length < 33)
        throw new Error("Truncated PNG header.");
    for (let i = 0; i < CONFIG.signature.length; i += 1)
        if (bytes[i] !== CONFIG.signature[i])
            throw new Error("Invalid PNG signature.");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(8) !== CONFIG.headerLength || chunkType(bytes, 12) !== CONFIG.header)
        throw new Error("Missing PNG IHDR.");
    verifyCrc(bytes, 12, 17, view.getUint32(29));
    const width = view.getUint32(16), height = view.getUint32(20), bits = bytes[24], color = bytes[25];
    const channels = color === 0 || color === 3 ? 1 : color === 2 ? 3 : color === 4 ? 2 : color === 6 ? 4 : 0;
    const validBits = color === 0 ? bits === 1 || bits === 2 || bits === 4 || bits === 8 || bits === 16 :
        color === 3 ? bits === 1 || bits === 2 || bits === 4 || bits === 8 : bits === 8 || bits === 16;
    if (width <= 0 || height <= 0 || width > CONFIG.maximumBytes || height > CONFIG.maximumBytes || channels === 0 || !validBits || bytes[26] !== 0 || bytes[27] !== 0 || (bytes[28] !== 0 && !(dimensionsOnly && bytes[28] === 1)))
        throw new Error("Unsupported PNG header; only non-interlaced standard color types are supported.");
    return { width, height, bits, color, channels };
}
function chunkType(bytes, offset) { return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]); }
function sample(row, index, bits) {
    if (bits === 16)
        return read16(row, index * 2);
    if (bits === 8)
        return row[index];
    const bit = index * bits;
    return (row[Math.floor(bit / 8)] >> (8 - bits - bit % 8)) & (2 ** bits - 1);
}
function read16(bytes, offset) { return bytes[offset] * 256 + bytes[offset + 1]; }
function colorSample(value, srgb) {
    return !srgb ? value : value <= CONFIG.srgbThreshold ? value / CONFIG.srgbDivisor :
        ((value + CONFIG.srgbOffset) / CONFIG.srgbScale) ** CONFIG.srgbExponent;
}
function restoreRow(row, previous, bpp, filter) {
    if (filter < 0 || filter > 4)
        throw new Error("Unsupported PNG filter.");
    for (let i = 0; i < row.length; i += 1) {
        const left = i >= bpp ? row[i - bpp] : 0, up = previous[i], corner = i >= bpp ? previous[i - bpp] : 0;
        const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
        const predictor = filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : filter === 4 ? (a <= b && a <= c ? left : b <= c ? up : corner) : 0;
        row[i] = (row[i] + predictor) & 255;
    }
}
function createCrcTable() {
    const table = new Uint32Array(256);
    for (let i = 0; i < table.length; i += 1) {
        let crc = i;
        for (let bit = 0; bit < 8; bit += 1)
            crc = (crc >>> 1) ^ ((crc & 1) !== 0 ? CONFIG.crcPolynomial : 0);
        table[i] = crc;
    }
    return table;
}
function verifyCrc(bytes, start, length, stored) {
    let crc = 0xffffffff;
    for (let i = start; i < start + length; i += 1)
        crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    if (((~crc) >>> 0) !== stored)
        throw new Error("PNG CRC mismatch.");
}
class PngStreamReader {
    reader;
    signal;
    chunk = new Uint8Array(0);
    offset = 0;
    constructor(reader, signal) {
        this.reader = reader;
        this.signal = signal;
    }
    async readExactly(destination) {
        let written = 0;
        while (written < destination.length) {
            this.signal?.throwIfAborted();
            if (this.offset >= this.chunk.length) {
                const result = await this.reader.read();
                if (result.done)
                    throw new Error("Truncated PNG scanline.");
                this.chunk = result.value;
                this.offset = 0;
            }
            const count = Math.min(destination.length - written, this.chunk.length - this.offset);
            destination.set(this.chunk.subarray(this.offset, this.offset + count), written);
            this.offset += count;
            written += count;
        }
    }
    async requireEnd() {
        this.signal?.throwIfAborted();
        if (this.offset < this.chunk.length || !(await this.reader.read()).done)
            throw new Error("Excess PNG scanline data.");
    }
    async dispose() { try {
        await this.reader.cancel();
    }
    finally {
        this.reader.releaseLock();
    } }
}
