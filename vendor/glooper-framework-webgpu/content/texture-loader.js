import { Texture2D, TextureDimensions, TextureLoadOptions, TextureColorSpace, SurfaceFormat, UseTextureBinaryReader, } from "@glooper/framework";
import { BrowserImageDecoder } from "./browser-image-decoder.js";
import { BROWSER_CONTENT_READER_CONFIG } from "./browser-content-reader-config.js";
import { TEXTURE_LOADER_CONFIG as CONFIG } from "./texture-loader-config.js";
import { PngImageDecoder } from "./png-image-decoder.js";
import { PNG_DECODER_CONFIG } from "./png-decoder-config.js";
export class TextureLoader {
    signal;
    requestCache;
    decoder = new BrowserImageDecoder();
    pending = new WeakMap();
    constructor(signal, requestCache = BROWSER_CONTENT_READER_CONFIG.requestCache) {
        this.signal = signal;
        this.requestCache = requestCache;
    }
    async load(content, assetName) {
        return this.loadInternal(content, assetName, undefined);
    }
    async loadWithOptions(content, assetName, options) { return this.loadInternal(content, assetName, options.maximumDimension); }
    async getDimensions(content, assetName) {
        const resolved = await this.fetchBytes(content, assetName);
        const ext = extension(resolved.url);
        if (ext === UseTextureBinaryReader.extension) {
            try {
                const data = UseTextureBinaryReader.read(resolved.bytes, resolved.url);
                return new TextureDimensions(data.width, data.height);
            }
            catch (error) {
                this.pending.get(content)?.delete(content.resolveAssetUrl(assetName));
                throw error;
            }
        }
        if (ext === PNG_DECODER_CONFIG.extension) {
            const size = PngImageDecoder.getDimensions(resolved.bytes);
            return new TextureDimensions(size.width, size.height);
        }
        const header = readImageDimensions(resolved.bytes, ext);
        if (header !== undefined)
            return header;
        const image = await this.decoder.decode(new Response(resolved.bytes), resolved.url);
        return new TextureDimensions(image.width, image.height);
    }
    async loadWithColorSpaceOptions(content, assetName, options) {
        return this.loadInternal(content, assetName, options.maximumDimension, options);
    }
    async loadInternal(content, assetName, maximumDimension, options) {
        const resolved = await this.fetchBytes(content, assetName);
        try {
            const ext = extension(resolved.url), srgb = options?.colorSpace === TextureColorSpace.srgb;
            let image;
            if (ext === UseTextureBinaryReader.extension) {
                const data = UseTextureBinaryReader.read(resolved.bytes, resolved.url);
                image = await PngImageDecoder.decodeUseTexture(data, maximumDimension, srgb, this.signal);
            }
            else if (ext === PNG_DECODER_CONFIG.extension && options !== undefined) {
                image = await PngImageDecoder.decode(resolved.bytes, options.maximumDimension, srgb, this.signal);
            }
            else {
                image = await this.decoder.decode(new Response(resolved.bytes), resolved.url, maximumDimension);
            }
            this.signal?.throwIfAborted();
            // Keep legacy byte uploads (including alpha classification). RGBA16 always uses typed storage.
            if (options === undefined && image.pixels instanceof Uint8Array) {
                return new Texture2D(content.graphicsDevice, image.width, image.height, image.pixels);
            }
            const format = image.pixels instanceof Float32Array ? SurfaceFormat.vector4 :
                srgb ? SurfaceFormat.colorSRgb : SurfaceFormat.color;
            const mipMap = options?.generateMipmaps ?? true;
            const texture = new Texture2D(content.graphicsDevice, image.width, image.height, mipMap, format);
            try {
                texture.setData(0, image.pixels);
                if (mipMap)
                    texture.generateMipmaps();
                return texture;
            }
            catch (error) {
                texture.dispose();
                throw error;
            }
        }
        finally {
            this.pending.get(content)?.delete(content.resolveAssetUrl(assetName));
        }
    }
    fetchBytes(content, assetName) {
        this.signal?.throwIfAborted();
        let cache = this.pending.get(content);
        if (cache === undefined) {
            cache = new Map();
            this.pending.set(content, cache);
        }
        const key = content.resolveAssetUrl(assetName), existing = cache.get(key);
        if (existing !== undefined)
            return existing;
        // Header preflight retains at most a small number of compressed files; decoded images are never cached here.
        if (cache.size >= CONFIG.maximumHeaderCacheEntries) {
            const oldest = cache.keys().next();
            if (!oldest.done)
                cache.delete(oldest.value);
        }
        const entries = cache;
        const pending = this.fetchTexture(content, assetName).then(async (resolved) => {
            const bytes = new Uint8Array(await resolved.response.arrayBuffer());
            this.signal?.throwIfAborted();
            if (bytes.byteLength > CONFIG.maximumHeaderCacheFileBytes && entries.get(key) === pending)
                entries.delete(key);
            return { bytes, url: resolved.url };
        }).catch((error) => { if (entries.get(key) === pending)
            entries.delete(key); throw error; });
        entries.set(key, pending);
        return pending;
    }
    async fetchTexture(content, assetName) {
        const candidates = content.resolveAssetUrlCandidates(assetName, CONFIG.supportedExtensions);
        for (let index = 0; index < candidates.length; index += 1) {
            const url = candidates[index];
            if (url === undefined)
                continue;
            const response = await fetch(url, { cache: this.requestCache, signal: this.signal ?? null });
            if (response.ok)
                return { response, url };
            if (response.status !== 404)
                throw new Error(`Texture could not be loaded: '${url}' (${response.status}).`);
        }
        throw new Error(`Texture asset was not found: '${assetName}'.`);
    }
}
function extension(url) { const clean = url.split(/[?#]/, 1)[0] ?? url; return clean.slice(clean.lastIndexOf(".")).toLowerCase(); }
function readImageDimensions(bytes, ext) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (ext === CONFIG.tgaExtension && bytes.length >= CONFIG.tgaHeaderSize)
        return new TextureDimensions(view.getUint16(12, true), view.getUint16(14, true));
    if (ext === ".bmp" && bytes.length >= 26 && bytes[0] === 66 && bytes[1] === 77) {
        const header = view.getUint32(14, true);
        if (header === 12)
            return new TextureDimensions(view.getUint16(18, true), view.getUint16(20, true));
        if (header >= 40)
            return new TextureDimensions(view.getInt32(18, true), Math.abs(view.getInt32(22, true)));
    }
    if ((ext === ".jpg" || ext === ".jpeg") && bytes[0] === 255 && bytes[1] === 216) {
        let offset = 2;
        while (offset + 4 <= bytes.length) {
            if (bytes[offset++] !== 255)
                throw new Error("Invalid JPEG marker.");
            while (bytes[offset] === 255)
                offset += 1;
            const marker = bytes[offset++];
            if (marker === 217 || marker === 218)
                break;
            if (marker === 1 || marker >= 208 && marker <= 215)
                continue;
            if (offset + 2 > bytes.length)
                break;
            const length = view.getUint16(offset);
            if (length < 2 || offset + length > bytes.length)
                throw new Error("Truncated JPEG segment.");
            if (marker >= 192 && marker <= 207 && marker !== 196 && marker !== 200 && marker !== 204) {
                if (length < 8)
                    throw new Error("Invalid JPEG frame header.");
                return new TextureDimensions(view.getUint16(offset + 5), view.getUint16(offset + 3));
            }
            offset += length;
        }
        throw new Error("JPEG frame dimensions are missing.");
    }
    return undefined;
}
