export class VertexPositionNormalTextureTangent {
    static vertexStride = 48;
    static positionOffset = 0;
    static normalOffset = 12;
    static textureCoordinateOffset = 24;
    static tangentOffset = 32;
    position;
    normal;
    textureCoordinate;
    tangent;
    constructor(position, normal, uv, tangent) {
        this.position = position.clone();
        this.normal = normal.clone();
        this.textureCoordinate = uv.clone();
        this.tangent = tangent.clone();
    }
    writeTo(values, offset) {
        values[offset] = this.position.x;
        values[offset + 1] = this.position.y;
        values[offset + 2] = this.position.z;
        values[offset + 3] = this.normal.x;
        values[offset + 4] = this.normal.y;
        values[offset + 5] = this.normal.z;
        values[offset + 6] = this.textureCoordinate.x;
        values[offset + 7] = this.textureCoordinate.y;
        values[offset + 8] = this.tangent.x;
        values[offset + 9] = this.tangent.y;
        values[offset + 10] = this.tangent.z;
        values[offset + 11] = this.tangent.w;
    }
}
