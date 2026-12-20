import { requireInt32 } from "../math/numeric.js";
export class Viewport {
    xValue;
    yValue;
    widthValue;
    heightValue;
    minDepthValue = 0;
    maxDepthValue = 1;
    constructor(x, y, width, height) {
        this.xValue = requireInt32(x, "x");
        this.yValue = requireInt32(y, "y");
        this.widthValue = requireInt32(width, "width");
        this.heightValue = requireInt32(height, "height");
    }
    get x() { return this.xValue; }
    set x(value) { this.xValue = requireInt32(value, "x"); }
    get y() { return this.yValue; }
    set y(value) { this.yValue = requireInt32(value, "y"); }
    get width() { return this.widthValue; }
    set width(value) { this.widthValue = requireInt32(value, "width"); }
    get height() { return this.heightValue; }
    set height(value) { this.heightValue = requireInt32(value, "height"); }
    get minDepth() { return this.minDepthValue; }
    set minDepth(value) { this.minDepthValue = Math.fround(value); }
    get maxDepth() { return this.maxDepthValue; }
    set maxDepth(value) { this.maxDepthValue = Math.fround(value); }
    /** @internal */
    clone() {
        const result = new Viewport(this.x, this.y, this.width, this.height);
        result.minDepth = this.minDepth;
        result.maxDepth = this.maxDepth;
        return result;
    }
}
