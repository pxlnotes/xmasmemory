import { Color } from "./color.js";
import { Vector3 } from "../math/vector3.js";
export class VertexPositionColor {
    positionValue;
    colorValue;
    constructor(position, color) { this.positionValue = position.clone(); this.colorValue = color.clone(); }
    get position() { return this.positionValue.clone(); }
    get color() { return this.colorValue.clone(); }
}
