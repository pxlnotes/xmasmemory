import { TEXTURE_LOADER_CONFIG as CONFIG } from "./texture-loader-config.js";
export class BrowserImageDecoder {
    async decode(response, url, maximumDimension) {
        if (response === undefined || response === null)
            throw new TypeError("response cannot be null.");
        if (url === undefined || url === null || url.length === 0)
            throw new TypeError("url cannot be empty.");
        if (maximumDimension !== undefined && (!Number.isInteger(maximumDimension) || maximumDimension <= 0)) {
            throw new RangeError("maximumDimension must be a positive integer.");
        }
        const extension = BrowserImageDecoder.extension(url);
        let image;
        if (extension === CONFIG.tgaExtension) {
            image = BrowserImageDecoder.decodeTga(new Uint8Array(await response.arrayBuffer()));
        }
        else
            image = await BrowserImageDecoder.decodeBrowserImage(await response.blob());
        if (maximumDimension === undefined ||
            (image.width <= maximumDimension && image.height <= maximumDimension))
            return image;
        return BrowserImageDecoder.resize(image, maximumDimension);
    }
    static async decodeBrowserImage(blob) {
        const bitmap = await createImageBitmap(blob, {
            colorSpaceConversion: "none", imageOrientation: "none", premultiplyAlpha: "none",
        });
        try {
            const canvas = document.createElement("canvas");
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const context = canvas.getContext("2d", {
                alpha: true, willReadFrequently: true, colorSpace: "srgb",
            });
            if (context === null)
                throw new Error("Browser 2D image decoding is unavailable.");
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(bitmap, 0, 0);
            const data = context.getImageData(0, 0, canvas.width, canvas.height);
            return { width: canvas.width, height: canvas.height, pixels: new Uint8Array(data.data) };
        }
        finally {
            bitmap.close();
        }
    }
    static resize(source, maximum) {
        const scale = maximum / Math.max(source.width, source.height);
        const width = Math.max(1, Math.round(source.width * scale));
        const height = Math.max(1, Math.round(source.height * scale));
        const input = new ImageData(new Uint8ClampedArray(source.pixels), source.width, source.height);
        const sourceCanvas = document.createElement("canvas");
        sourceCanvas.width = source.width;
        sourceCanvas.height = source.height;
        sourceCanvas.getContext("2d")?.putImageData(input, 0, 0);
        const output = document.createElement("canvas");
        output.width = width;
        output.height = height;
        const context = output.getContext("2d", {
            alpha: true, willReadFrequently: true, colorSpace: "srgb",
        });
        if (context === null)
            throw new Error("Browser image resizing is unavailable.");
        context.imageSmoothingEnabled = false;
        context.drawImage(sourceCanvas, 0, 0, width, height);
        return { width, height, pixels: new Uint8Array(context.getImageData(0, 0, width, height).data) };
    }
    static decodeTga(bytes) {
        if (bytes.length < CONFIG.tgaHeaderSize)
            throw new Error("TGA header is truncated.");
        const idLength = bytes[0] ?? 0, colorMapType = bytes[1] ?? 0, imageType = bytes[2] ?? 0;
        const width = (bytes[12] ?? 0) | ((bytes[13] ?? 0) << 8);
        const height = (bytes[14] ?? 0) | ((bytes[15] ?? 0) << 8), bits = bytes[16] ?? 0;
        const descriptor = bytes[17] ?? 0;
        if (colorMapType !== 0 || width <= 0 || height <= 0 || (bits !== 24 && bits !== 32) ||
            (imageType !== CONFIG.tgaUncompressedTrueColorType && imageType !== CONFIG.tgaRleTrueColorType)) {
            throw new Error("Only 24/32-bit true-color TGA images are supported.");
        }
        const sourceComponents = bits / 8, start = CONFIG.tgaHeaderSize + idLength;
        const pixelCount = width * height;
        if (!Number.isSafeInteger(pixelCount) || pixelCount > Math.floor(0x7fffffff / 4)) {
            throw new RangeError("TGA dimensions exceed the supported image size.");
        }
        const pixels = new Uint8Array(pixelCount * CONFIG.rgbaComponentCount);
        let sourceIndex = start, pixelIndex = 0;
        while (pixelIndex < pixelCount) {
            let count = 1, rle = false;
            if (imageType === CONFIG.tgaRleTrueColorType) {
                const header = bytes[sourceIndex++];
                if (header === undefined)
                    throw new Error("TGA RLE packet is truncated.");
                count = (header & 0x7f) + 1;
                rle = (header & 0x80) !== 0;
            }
            let blue = 0, green = 0, red = 0, alpha = 255;
            if (pixelIndex + count > pixelCount)
                throw new Error("TGA RLE packet exceeds the image bounds.");
            for (let item = 0; item < count && pixelIndex < pixelCount; item += 1) {
                if (!rle || item === 0) {
                    blue = bytes[sourceIndex++] ?? -1;
                    green = bytes[sourceIndex++] ?? -1;
                    red = bytes[sourceIndex++] ?? -1;
                    alpha = sourceComponents === 4 ?
                        (bytes[sourceIndex++] ?? -1) : CONFIG.opaqueAlpha;
                    if (blue < 0 || green < 0 || red < 0 || alpha < 0)
                        throw new Error("TGA pixel data is truncated.");
                }
                const sourceX = pixelIndex % width, sourceY = Math.floor(pixelIndex / width);
                const x = (descriptor & CONFIG.tgaRightOriginMask) !== 0 ? width - 1 - sourceX : sourceX;
                const y = (descriptor & CONFIG.tgaTopOriginMask) !== 0 ? sourceY : height - 1 - sourceY;
                const destination = (y * width + x) * 4;
                pixels[destination] = red;
                pixels[destination + 1] = green;
                pixels[destination + 2] = blue;
                pixels[destination + 3] = alpha;
                pixelIndex += 1;
            }
        }
        return { width, height, pixels };
    }
    static extension(url) {
        const clean = url.split(/[?#]/, 1)[0] ?? url;
        const dot = clean.lastIndexOf(".");
        return dot < 0 ? "" : clean.slice(dot).toLowerCase();
    }
}
