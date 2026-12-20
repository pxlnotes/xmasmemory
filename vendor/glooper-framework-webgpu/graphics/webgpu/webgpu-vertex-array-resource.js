import { WebGpuInstanceBufferResource } from "./webgpu-instance-buffer-resource.js";
export class WebGpuVertexArrayResource {
    graphicsDevice;
    attributes = [];
    vertexBufferValue;
    arrayStrideValue = 0;
    indexBufferValue;
    instanceAttributes = [];
    instanceBufferValue;
    instanceStrideValue = 0;
    disposed = false;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
    }
    get vertexAttributes() {
        this.throwIfDisposed();
        return this.attributes;
    }
    get vertexBuffer() {
        this.throwIfDisposed();
        if (this.vertexBufferValue === undefined) {
            throw new Error("The WebGPU vertex array has no vertex buffer.");
        }
        return this.vertexBufferValue;
    }
    get arrayStride() {
        this.throwIfDisposed();
        return this.arrayStrideValue;
    }
    get indexBuffer() { return this.indexBufferValue; }
    get instanceBuffer() { return this.instanceBufferValue; }
    get instanceAttributesValue() { return this.instanceAttributes; }
    get instanceStride() { return this.instanceStrideValue; }
    getVertexBufferLayouts() {
        this.throwIfDisposed();
        const layouts = [{ arrayStride: this.arrayStrideValue,
                stepMode: "vertex", attributes: this.attributes }];
        if (this.instanceAttributes.length > 0)
            layouts.push({ arrayStride: this.instanceStrideValue,
                stepMode: "instance", attributes: this.instanceAttributes });
        const defaults = [];
        if (!this.hasAttribute(1))
            defaults.push({ shaderLocation: 1, offset: 0, format: "float32x3" });
        if (!this.hasAttribute(2))
            defaults.push({ shaderLocation: 2, offset: 12, format: "float32x2" });
        if (!this.hasAttribute(3))
            defaults.push({ shaderLocation: 3, offset: 20, format: "float32x4" });
        if (defaults.length > 0)
            layouts.push({ arrayStride: 36, stepMode: "instance", attributes: defaults });
        return layouts;
    }
    bindBuffers(pass, instanceCount) {
        pass.setVertexBuffer(0, this.vertexBuffer.gpuBuffer);
        if (this.instanceBufferValue !== undefined)
            pass.setVertexBuffer(1, this.instanceBufferValue.gpuBuffer);
        const layouts = this.getVertexBufferLayouts();
        const baseLayoutCount = this.instanceAttributes.length > 0 ? 2 : 1;
        if (layouts.length > baseLayoutCount) {
            pass.setVertexBuffer(baseLayoutCount, this.graphicsDevice.getMissingAttributeBuffer(instanceCount));
        }
        if (this.indexBufferValue !== undefined) {
            pass.setIndexBuffer(this.indexBufferValue.gpuBuffer, this.indexBufferValue.format);
        }
    }
    hasAttribute(location) {
        for (let index = 0; index < this.attributes.length; index += 1) {
            if (this.attributes[index]?.shaderLocation === location)
                return true;
        }
        for (let index = 0; index < this.instanceAttributes.length; index += 1) {
            if (this.instanceAttributes[index]?.shaderLocation === location)
                return true;
        }
        return false;
    }
    bind() {
        this.throwIfDisposed();
        this.graphicsDevice.bindVertexArray(this);
    }
    unbind() {
        this.throwIfDisposed();
        this.graphicsDevice.unbindVertexArray(this);
    }
    addAttribute(index, size, stride, offset, _normalized) {
        this.throwIfDisposed();
        this.validateAttribute(index, size, stride, offset);
        this.vertexBufferValue = this.graphicsDevice.boundVertexBuffer;
        if (this.vertexBufferValue === undefined) {
            throw new Error("A vertex buffer must be bound before adding an attribute.");
        }
        if (this.vertexBufferValue.device !== this.graphicsDevice) {
            throw new Error("The vertex buffer does not belong to this WebGPU graphics device.");
        }
        if (this.arrayStrideValue !== 0 && this.arrayStrideValue !== stride) {
            throw new Error("All per-vertex attributes must use the same vertex stride.");
        }
        this.throwIfDuplicateAttribute(index);
        this.arrayStrideValue = stride;
        this.attributes.push({
            shaderLocation: index,
            offset,
            format: this.getFloatFormat(size),
        });
    }
    addInstancedAttribute(instanceBuffer, index, size, stride, offset, _normalized) {
        this.throwIfDisposed();
        this.validateAttribute(index, size, stride, offset);
        if (!(instanceBuffer instanceof WebGpuInstanceBufferResource)) {
            throw new Error("WebGPU vertex arrays require a WebGPU instance buffer.");
        }
        if (instanceBuffer.device !== this.graphicsDevice) {
            throw new Error("The instance buffer does not belong to this WebGPU graphics device.");
        }
        if (this.instanceBufferValue !== undefined && this.instanceBufferValue !== instanceBuffer) {
            throw new Error("One vertex array cannot use multiple instance buffers.");
        }
        if (stride !== instanceBuffer.instanceStride) {
            throw new Error("The instance attribute stride does not match the instance buffer stride.");
        }
        if (this.instanceStrideValue !== 0 && this.instanceStrideValue !== stride) {
            throw new Error("All per-instance attributes must use the same instance stride.");
        }
        this.throwIfDuplicateAttribute(index);
        this.instanceBufferValue = instanceBuffer;
        this.instanceStrideValue = stride;
        this.instanceAttributes.push({ shaderLocation: index, offset, format: this.getFloatFormat(size) });
    }
    setIndexBuffer(indexBuffer) {
        this.throwIfDisposed();
        if (indexBuffer === undefined || indexBuffer === null)
            throw new TypeError("indexBuffer cannot be null.");
        if (indexBuffer.device !== this.graphicsDevice) {
            throw new Error("The index buffer does not belong to this WebGPU graphics device.");
        }
        this.indexBufferValue = indexBuffer;
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.graphicsDevice.unbindVertexArray(this);
        this.attributes.length = 0;
        this.instanceAttributes.length = 0;
        this.vertexBufferValue = undefined;
        this.indexBufferValue = undefined;
        this.instanceBufferValue = undefined;
        this.disposed = true;
    }
    getFloatFormat(size) {
        switch (size) {
            case 1: return "float32";
            case 2: return "float32x2";
            case 3: return "float32x3";
            case 4: return "float32x4";
            default: throw new RangeError("Vertex attribute size must be between 1 and 4.");
        }
    }
    validateAttribute(index, size, stride, offset) {
        if (!Number.isInteger(index) || index < 0 ||
            index >= this.graphicsDevice.capabilities.maximumVertexAttributes) {
            throw new RangeError("Vertex attribute index exceeds the WebGPU device limit.");
        }
        if (!Number.isInteger(size) || size < 1 || size > 4) {
            throw new RangeError("Vertex attribute size must be between 1 and 4.");
        }
        if (!Number.isInteger(stride) || stride <= 0 || stride % 4 !== 0 ||
            stride > this.graphicsDevice.capabilities.maximumVertexBufferArrayStride) {
            throw new RangeError("Vertex attribute stride is invalid.");
        }
        if (!Number.isInteger(offset) || offset < 0 || offset % 4 !== 0 || offset + (size * 4) > stride) {
            throw new RangeError("Vertex attribute offset is outside its stride.");
        }
    }
    throwIfDuplicateAttribute(index) {
        if (this.hasAttribute(index))
            throw new Error("Vertex attribute index is already configured.");
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("WebGpuVertexArrayResource has been disposed.");
        }
    }
}
