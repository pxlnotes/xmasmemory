export class TextureDimensions {
    width;
    height;
    constructor(width, height) {
        requireInt32(width, "width");
        if (width <= 0) {
            throw new RangeError("width must be a positive integer.");
        }
        requireInt32(height, "height");
        if (height <= 0) {
            throw new RangeError("height must be a positive integer.");
        }
        this.width = width;
        this.height = height;
    }
    /** @internal */
    equals(other) {
        return this.width === other.width && this.height === other.height;
    }
}
import { requireInt32 } from "../math/numeric.js";
