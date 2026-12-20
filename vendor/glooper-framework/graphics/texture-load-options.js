import { requireInt32 } from "../math/numeric.js";
import { TextureColorSpace } from "./texture-color-space.js";
export class TextureLoadOptions {
    maximumDimension;
    colorSpace;
    generateMipmaps;
    constructor(maximumDimension, colorSpace = TextureColorSpace.legacy, generateMipmaps) {
        this.maximumDimension = maximumDimension;
        this.colorSpace = colorSpace;
        this.generateMipmaps = generateMipmaps;
        requireInt32(maximumDimension, "maximumDimension");
        if (maximumDimension <= 0) {
            throw new RangeError("maximumDimension must be a positive integer.");
        }
        if (colorSpace !== TextureColorSpace.legacy && colorSpace !== TextureColorSpace.linear && colorSpace !== TextureColorSpace.srgb) {
            throw new RangeError("Invalid texture color space.");
        }
        if (generateMipmaps !== undefined && typeof generateMipmaps !== "boolean")
            throw new TypeError("Invalid mipmap option.");
        if (colorSpace === TextureColorSpace.legacy && generateMipmaps !== undefined)
            throw new Error("Explicit mipmap policy requires explicit color space.");
        Object.freeze(this);
    }
}
