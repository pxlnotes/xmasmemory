import { requireInt32 } from "./numeric.js";
/** Top-left pixel bounds; right and bottom are exclusive. */
export class Rectangle {
    x;
    y;
    width;
    height;
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        requireInt32(x, "x");
        requireInt32(y, "y");
        requireInt32(width, "width");
        requireInt32(height, "height");
        if (width < 0 || height < 0)
            throw new RangeError("Rectangle dimensions must be nonnegative.");
        requireInt32(x + width, "right");
        requireInt32(y + height, "bottom");
        Object.freeze(this);
    }
    static get empty() { return new Rectangle(0, 0, 0, 0); }
    get left() { return this.x; }
    get top() { return this.y; }
    get right() { return this.x + this.width; }
    get bottom() { return this.y + this.height; }
    get isEmpty() { return this.width === 0 || this.height === 0; }
    contains(x, y) { return x >= this.left && x < this.right && y >= this.top && y < this.bottom; }
    intersects(v) { return !this.isEmpty && !v.isEmpty && this.left < v.right && this.right > v.left && this.top < v.bottom && this.bottom > v.top; }
    equals(v) { return this.x === v.x && this.y === v.y && this.width === v.width && this.height === v.height; }
}
