import { ShaderParameterType } from "./shader-parameter-info.js";
export class Shader {
    graphicsDevice;
    resource;
    disposed = false;
    constructor(graphicsDevice, vertexSource, fragmentSource) {
        this.graphicsDevice = graphicsDevice;
        if (vertexSource.trim().length === 0) {
            throw new Error("Vertex shader source cannot be empty.");
        }
        if (fragmentSource.trim().length === 0) {
            throw new Error("Fragment shader source cannot be empty.");
        }
        this.resource = graphicsDevice.createShaderResource(vertexSource, fragmentSource);
    }
    use() {
        this.throwIfDisposed();
        this.resource.use();
    }
    setInt(name, value) {
        this.throwIfDisposed();
        this.resource.setInt(name, value);
    }
    setFloat(name, value) {
        this.throwIfDisposed();
        this.resource.setFloat(name, value);
    }
    setVector2(name, value) {
        this.throwIfDisposed();
        this.resource.setVector2(name, value);
    }
    setVector3(name, value) {
        this.throwIfDisposed();
        this.resource.setVector3(name, value);
    }
    setColor(name, value) {
        this.throwIfDisposed();
        this.resource.setColor(name, value);
    }
    setMatrix(name, value) {
        this.throwIfDisposed();
        this.resource.setMatrix(name, value);
    }
    tryGetParameterInfo(name) {
        this.throwIfDisposed();
        if (name.trim().length === 0)
            throw new Error("Shader parameter name cannot be empty.");
        const extended = this.resource;
        if (typeof extended.tryGetParameterInfo !== "function") {
            throw new Error("Extended shader parameters are not supported.");
        }
        return extended.tryGetParameterInfo(name);
    }
    setVector4(name, value) {
        this.requireParameter(name, ShaderParameterType.vector4, 1).setVector4(name, value);
    }
    setFloatArray(name, values) {
        this.throwIfDisposed();
        if (values.length === 0)
            return;
        this.requireParameter(name, ShaderParameterType.float, values.length).setFloatArray(name, values);
    }
    setVector2Array(name, values) {
        this.throwIfDisposed();
        if (values.length === 0)
            return;
        this.requireParameter(name, ShaderParameterType.vector2, values.length).setVector2Array(name, values);
    }
    setVector3Array(name, values) {
        this.throwIfDisposed();
        if (values.length === 0)
            return;
        this.requireParameter(name, ShaderParameterType.vector3, values.length).setVector3Array(name, values);
    }
    setVector4Array(name, values) {
        this.throwIfDisposed();
        if (values.length === 0)
            return;
        this.requireParameter(name, ShaderParameterType.vector4, values.length).setVector4Array(name, values);
    }
    setMatrixArray(name, values) {
        this.throwIfDisposed();
        if (values.length === 0)
            return;
        this.requireParameter(name, ShaderParameterType.matrix, values.length).setMatrixArray(name, values);
    }
    requireParameter(name, type, count) {
        const info = this.tryGetParameterInfo(name);
        if (info === undefined)
            throw new Error(`Shader parameter '${name}' is missing or inactive.`);
        if (info.type !== type || count > info.elementCount) {
            throw new Error(`Shader parameter '${name}' has a different type or insufficient array capacity.`);
        }
        return this.resource;
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.resource.dispose();
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("Shader has been disposed.");
        }
    }
}
