import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
export class VertexPositionNormalTexture {
    positionValue;
    normalValue;
    textureCoordinateValue;
    constructor(position, normal, textureCoordinate) {
        this.positionValue = position.clone();
        this.normalValue = normal.clone();
        this.textureCoordinateValue = textureCoordinate.clone();
    }
    get position() { return this.positionValue.clone(); }
    get normal() { return this.normalValue.clone(); }
    get textureCoordinate() { return this.textureCoordinateValue.clone(); }
}
