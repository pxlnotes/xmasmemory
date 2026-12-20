export var ShaderParameterType;
(function (ShaderParameterType) {
    ShaderParameterType[ShaderParameterType["float"] = 0] = "float";
    ShaderParameterType[ShaderParameterType["vector2"] = 1] = "vector2";
    ShaderParameterType[ShaderParameterType["vector3"] = 2] = "vector3";
    ShaderParameterType[ShaderParameterType["vector4"] = 3] = "vector4";
    ShaderParameterType[ShaderParameterType["matrix"] = 4] = "matrix";
    ShaderParameterType[ShaderParameterType["int"] = 5] = "int";
    ShaderParameterType[ShaderParameterType["sampler2D"] = 6] = "sampler2D";
    ShaderParameterType[ShaderParameterType["samplerCube"] = 7] = "samplerCube";
})(ShaderParameterType || (ShaderParameterType = {}));
export class ShaderParameterInfo {
    type;
    elementCount;
    constructor(type, elementCount) {
        this.type = type;
        this.elementCount = elementCount;
        if (!Number.isInteger(type) || typeof ShaderParameterType[type] !== "string") {
            throw new RangeError("Invalid shader parameter type.");
        }
        if (!Number.isInteger(elementCount) || elementCount <= 0 || elementCount > 2147483647) {
            throw new RangeError("Shader parameter element count must be a positive Int32.");
        }
        Object.freeze(this);
    }
}
