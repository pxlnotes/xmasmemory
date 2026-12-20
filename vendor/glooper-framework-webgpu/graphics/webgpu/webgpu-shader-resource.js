import { PrimitiveType, ShaderParameterType, ShaderParameterInfo, } from "@glooper/framework";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
import { WebGpuUniformBufferResource } from "./webgpu-uniform-buffer-resource.js";
import { WebGpuParameterLayout } from "./webgpu-parameter-layout.js";
import { webGpuBlendState, webGpuCullMode, webGpuDepthState } from "./webgpu-render-states.js";
export class WebGpuShaderResource {
    graphicsDevice;
    vertexModule;
    fragmentModule;
    pipelines = new Map();
    bindingLayouts = new Map();
    pipelineBindings = new Map();
    dynamicUniformOffset = new Uint32Array(1);
    uniforms = new Map();
    uniformNames = [];
    textures = new Map();
    textureNames = [];
    uniformValues;
    uniformIntegers;
    uniformBuffers = [];
    uniformByteSize;
    uniformSliceSize;
    uniformBufferIndex = 0;
    uniformBufferOffset = 0;
    cachedBindingSets = [];
    bindingTextures = [];
    bindingSamplers = [];
    parameterLayout;
    nextBindingSetReplacement = 0;
    disposed = false;
    get pipelineCount() { return this.pipelines.size; }
    constructor(graphicsDevice, vertexSource, fragmentSource) {
        this.graphicsDevice = graphicsDevice;
        if (vertexSource === undefined || vertexSource === null || vertexSource.trim().length === 0) {
            throw new TypeError("vertexSource cannot be empty.");
        }
        if (fragmentSource === undefined || fragmentSource === null || fragmentSource.trim().length === 0) {
            throw new TypeError("fragmentSource cannot be empty.");
        }
        let floatCount;
        if (WebGpuParameterLayout.isExtended(vertexSource) || WebGpuParameterLayout.isExtended(fragmentSource)) {
            const layout = new WebGpuParameterLayout(vertexSource, fragmentSource, graphicsDevice.device.limits.maxUniformBufferBindingSize);
            this.parameterLayout = layout;
            floatCount = layout.byteSize / 4;
            for (let stage = 1; stage <= 2; stage += 1) {
                let count = 0;
                for (let i = 0; i < layout.resources.length; i += 1)
                    if ((layout.resources[i].visibility & stage) !== 0)
                        count += 1;
                if (count > graphicsDevice.device.limits.maxSampledTexturesPerShaderStage || count > graphicsDevice.device.limits.maxSamplersPerShaderStage) {
                    throw new RangeError("V1 shader resources exceed the enabled stage limits.");
                }
            }
            for (let i = 0; i < layout.parameters.length; i += 1) {
                const p = layout.parameters[i];
                this.uniformNames.push(p.name);
                this.uniforms.set(p.name, { offset: p.offset, componentCount: p.info.elementCount === 1 ? p.components : p.stride * p.info.elementCount,
                    integer: p.info.type === ShaderParameterType.int });
            }
            for (let i = 0; i < layout.resources.length; i += 1) {
                const r = layout.resources[i];
                this.textureNames.push(r.name);
                this.textures.set(r.name, { textureBinding: r.textureBinding, samplerBinding: r.samplerBinding, slot: r.defaultSlot, declaration: r });
            }
            vertexSource = layout.generate(vertexSource);
            fragmentSource = layout.generate(fragmentSource);
        }
        else
            floatCount = this.parseMetadata(`${vertexSource}\n${fragmentSource}`);
        this.vertexModule = graphicsDevice.device.createShaderModule({
            label: "GLooper vertex shader", code: vertexSource
        });
        this.fragmentModule = vertexSource === fragmentSource ? this.vertexModule :
            graphicsDevice.device.createShaderModule({ label: "GLooper fragment shader", code: fragmentSource });
        this.uniformValues = new Float32Array(floatCount);
        this.uniformIntegers = new Int32Array(this.uniformValues.buffer);
        this.uniformByteSize = floatCount * 4;
        const alignment = graphicsDevice.device.limits.minUniformBufferOffsetAlignment;
        this.uniformSliceSize = this.uniformByteSize === 0 ? 0 :
            Math.ceil(this.uniformByteSize / alignment) * alignment;
        if (this.uniformByteSize > 0)
            this.uniformBuffers.push(this.createUniformArena());
    }
    beginFrame() {
        this.throwIfDisposed();
        this.uniformBufferIndex = 0;
        this.uniformBufferOffset = 0;
    }
    use() { this.throwIfDisposed(); this.graphicsDevice.bindShader(this); }
    setInt(name, value) {
        this.throwIfDisposed();
        if (!Number.isInteger(value) || value < CONFIG.minimumInt32 || value > CONFIG.maximumInt32) {
            throw new RangeError("Shader integer values must be Int32 values.");
        }
        const texture = this.textures.get(name);
        if (texture !== undefined) {
            if (value < 0 || value >= this.graphicsDevice.graphicsCapabilities.maximumCombinedTextureSlots)
                throw new RangeError("Invalid shader texture slot.");
            texture.slot = value;
        }
        if (this.parameterLayout !== undefined && texture === undefined) {
            const uniform = this.requireUniform(name, 1, true);
            this.uniformIntegers[uniform.offset] = value;
            return;
        }
        const uniform = this.uniforms.get(name);
        if (uniform === undefined) {
            if (texture === undefined)
                throw new Error(`Shader uniform not found: '${name}'.`);
            return;
        }
        this.validateUniformType(name, uniform, 1, this.parameterLayout === undefined ? undefined : true);
        if (uniform.integer)
            this.uniformIntegers[uniform.offset] = value;
        else
            this.uniformValues[uniform.offset] = value;
    }
    setFloat(name, value) {
        this.throwIfDisposed();
        const uniform = this.requireUniform(name, 1, false);
        this.uniformValues[uniform.offset] = value;
    }
    setVector2(name, value) {
        this.throwIfDisposed();
        if (value === undefined || value === null)
            throw new TypeError("value cannot be null.");
        const uniform = this.requireUniform(name, 2, false);
        this.uniformValues[uniform.offset] = value.x;
        this.uniformValues[uniform.offset + 1] = value.y;
    }
    setVector3(name, value) {
        this.throwIfDisposed();
        if (value === undefined || value === null)
            throw new TypeError("value cannot be null.");
        const uniform = this.requireUniform(name, 3, false);
        this.uniformValues[uniform.offset] = value.x;
        this.uniformValues[uniform.offset + 1] = value.y;
        this.uniformValues[uniform.offset + 2] = value.z;
    }
    setColor(name, value) {
        this.throwIfDisposed();
        if (value === undefined || value === null)
            throw new TypeError("value cannot be null.");
        const uniform = this.requireUniform(name, 4, false);
        this.uniformValues[uniform.offset] = value.r;
        this.uniformValues[uniform.offset + 1] = value.g;
        this.uniformValues[uniform.offset + 2] = value.b;
        this.uniformValues[uniform.offset + 3] = value.a;
    }
    setMatrix(name, value) {
        this.throwIfDisposed();
        if (value === undefined || value === null)
            throw new TypeError("value cannot be null.");
        const uniform = this.requireUniform(name, 16, false);
        this.writeMatrix(uniform.offset, value);
    }
    tryGetParameterInfo(name) {
        this.throwIfDisposed();
        const entry = this.parameterLayout?.byName.get(name);
        if (entry !== undefined)
            return entry.info;
        const resource = this.parameterLayout?.resourcesByName.get(name);
        if (resource !== undefined)
            return new ShaderParameterInfo(resource.dimension === "cube" ? ShaderParameterType.samplerCube : ShaderParameterType.sampler2D, 1);
        // Legacy metadata describes float ranges, not arbitrary typed arrays. Keep that contract unchanged.
        const value = this.uniforms.get(name);
        if (value === undefined || this.parameterLayout !== undefined)
            return undefined;
        const type = value.integer ? ShaderParameterType.int : value.componentCount === 1 ? ShaderParameterType.float :
            value.componentCount === 2 ? ShaderParameterType.vector2 : value.componentCount === 3 ? ShaderParameterType.vector3 :
                value.componentCount === 4 ? ShaderParameterType.vector4 : value.componentCount === 16 ? ShaderParameterType.matrix : undefined;
        return type === undefined ? undefined : new ShaderParameterInfo(type, 1);
    }
    setVector4(name, value) {
        this.throwIfDisposed();
        const entry = this.requireUniform(name, 4, false), o = entry.offset;
        this.uniformValues[o] = value.x;
        this.uniformValues[o + 1] = value.y;
        this.uniformValues[o + 2] = value.z;
        this.uniformValues[o + 3] = value.w;
    }
    setFloatArray(name, values) {
        const entry = this.requireArray(name, ShaderParameterType.float, values.length);
        for (let i = 0; i < values.length; i += 1)
            this.uniformValues[entry.offset + i * entry.stride] = values[i];
    }
    setVector2Array(name, values) {
        const entry = this.requireArray(name, ShaderParameterType.vector2, values.length);
        for (let i = 0; i < values.length; i += 1) {
            const o = entry.offset + i * entry.stride, v = values[i];
            this.uniformValues[o] = v.x;
            this.uniformValues[o + 1] = v.y;
        }
    }
    setVector3Array(name, values) {
        const entry = this.requireArray(name, ShaderParameterType.vector3, values.length);
        for (let i = 0; i < values.length; i += 1) {
            const o = entry.offset + i * entry.stride, v = values[i];
            this.uniformValues[o] = v.x;
            this.uniformValues[o + 1] = v.y;
            this.uniformValues[o + 2] = v.z;
        }
    }
    setVector4Array(name, values) {
        const entry = this.requireArray(name, ShaderParameterType.vector4, values.length);
        for (let i = 0; i < values.length; i += 1) {
            const o = entry.offset + i * entry.stride, v = values[i];
            this.uniformValues[o] = v.x;
            this.uniformValues[o + 1] = v.y;
            this.uniformValues[o + 2] = v.z;
            this.uniformValues[o + 3] = v.w;
        }
    }
    setMatrixArray(name, values) {
        const entry = this.requireArray(name, ShaderParameterType.matrix, values.length);
        for (let i = 0; i < values.length; i += 1)
            this.writeMatrix(entry.offset + i * entry.stride, values[i]);
    }
    requireArray(name, type, count) {
        this.throwIfDisposed();
        const entry = this.parameterLayout?.byName.get(name);
        if (entry === undefined || entry.info.type !== type || count > entry.info.elementCount)
            throw new Error(`Invalid V1 shader array '${name}'.`);
        return entry;
    }
    writeMatrix(offset, value) {
        const a = this.uniformValues;
        a[offset] = value.m11;
        a[offset + 1] = value.m12;
        a[offset + 2] = value.m13;
        a[offset + 3] = value.m14;
        a[offset + 4] = value.m21;
        a[offset + 5] = value.m22;
        a[offset + 6] = value.m23;
        a[offset + 7] = value.m24;
        a[offset + 8] = value.m31;
        a[offset + 9] = value.m32;
        a[offset + 10] = value.m33;
        a[offset + 11] = value.m34;
        a[offset + 12] = value.m41;
        a[offset + 13] = value.m42;
        a[offset + 14] = value.m43;
        a[offset + 15] = value.m44;
    }
    getPipeline(primitiveType, vertexArray) {
        this.throwIfDisposed();
        const topology = this.graphicsDevice.getTopology(primitiveType);
        const layouts = vertexArray.getVertexBufferLayouts();
        const bindingKey = this.createBindingLayoutKey();
        const key = this.createPipelineKey(topology, layouts) + bindingKey;
        const existing = this.pipelines.get(key);
        if (existing !== undefined)
            return existing;
        const bindingLayout = this.getBindingLayout(bindingKey);
        const colorTargets = [];
        const formats = this.graphicsDevice.activeColorFormats;
        for (let i = 0; i < formats.length; i += 1) {
            const colorTarget = { format: formats[i], writeMask: this.graphicsDevice.blendState.colorWriteChannels };
            if (this.graphicsDevice.blendEnabled && this.graphicsDevice.isColorFormatBlendable(colorTarget.format)) {
                const blend = webGpuBlendState(this.graphicsDevice.blendState);
                if (blend !== undefined)
                    colorTarget.blend = blend;
            }
            colorTargets.push(colorTarget);
        }
        if (this.parameterLayout !== undefined && this.graphicsDevice.blendEnabled && !this.graphicsDevice.isActiveColorFormatBlendable) {
            throw new Error("Blending is unavailable for the active float32 attachment; select an opaque state.");
        }
        const descriptor = { label: "GLooper render pipeline", layout: bindingLayout.pipeline,
            vertex: { module: this.vertexModule, entryPoint: CONFIG.vertexEntryPoint, buffers: layouts },
            fragment: { module: this.fragmentModule, entryPoint: CONFIG.fragmentEntryPoint, targets: colorTargets },
            primitive: { topology, frontFace: "ccw", cullMode: webGpuCullMode(this.graphicsDevice.rasterizerState) } };
        if (this.graphicsDevice.hasActiveDepthAttachment)
            descriptor.depthStencil = webGpuDepthState(this.graphicsDevice.depthStencilState, this.graphicsDevice.rasterizerState, this.graphicsDevice.activeDepthFormat);
        const pipeline = this.graphicsDevice.device.createRenderPipeline(descriptor);
        this.pipelineBindings.set(pipeline, bindingLayout);
        this.pipelines.set(key, pipeline);
        return pipeline;
    }
    applyBindings(pipeline, pass) {
        this.throwIfDisposed();
        if (this.uniformByteSize === 0 && this.textures.size === 0)
            return;
        const layout = this.pipelineBindings.get(pipeline);
        if (layout === undefined)
            throw new Error("Shader pipeline has no owned binding layout.");
        const textures = this.bindingTextures;
        let uniformBuffer;
        let uniformOffset = 0;
        if (this.uniformByteSize > 0) {
            const allocation = this.allocateUniformSlice();
            allocation.buffer.setData(this.uniformValues, allocation.offset);
            this.graphicsDevice.recordUniformUpload();
            uniformBuffer = allocation.buffer.gpuBuffer;
            uniformOffset = allocation.offset;
        }
        for (let index = 0; index < this.textureNames.length; index += 1) {
            const name = this.textureNames[index];
            if (name === undefined)
                continue;
            const metadata = this.textures.get(name);
            if (metadata === undefined)
                continue;
            const texture = this.resolveTexture(metadata);
            textures[index] = texture;
            this.bindingSamplers[index] = this.graphicsDevice.getTextureSampler(metadata.slot, texture, metadata.declaration?.sampleType ?? this.textureSampleType(texture));
        }
        let bindGroup;
        for (let cacheIndex = 0; cacheIndex < this.cachedBindingSets.length; cacheIndex += 1) {
            const cached = this.cachedBindingSets[cacheIndex];
            if (cached === undefined || cached.layout !== layout ||
                cached.uniformBuffer !== uniformBuffer ||
                cached.textures.length !== textures.length)
                continue;
            let texturesMatch = true;
            for (let textureIndex = 0; textureIndex < textures.length; textureIndex += 1) {
                if (cached.textures[textureIndex] !== textures[textureIndex] || cached.samplers[textureIndex] !== this.bindingSamplers[textureIndex]) {
                    texturesMatch = false;
                    break;
                }
            }
            if (texturesMatch) {
                bindGroup = cached.bindGroup;
                break;
            }
        }
        if (bindGroup === undefined) {
            const entries = [];
            if (uniformBuffer !== undefined) {
                entries.push({ binding: CONFIG.uniformBinding, resource: { buffer: uniformBuffer,
                        offset: 0, size: this.uniformByteSize } });
            }
            for (let index = 0; index < this.textureNames.length; index += 1) {
                const name = this.textureNames[index];
                if (name === undefined)
                    continue;
                const metadata = this.textures.get(name), texture = textures[index];
                if (metadata === undefined || texture === undefined)
                    continue;
                entries.push({ binding: metadata.textureBinding, resource: texture.view });
                entries.push({ binding: metadata.samplerBinding, resource: this.bindingSamplers[index] });
            }
            bindGroup = this.graphicsDevice.device.createBindGroup({
                label: CONFIG.bindGroupLabel, layout: layout.bindings, entries
            });
            const cachedTextures = [];
            for (let index = 0; index < textures.length; index += 1) {
                const texture = textures[index];
                if (texture !== undefined)
                    cachedTextures.push(texture);
            }
            const cached = { layout, uniformBuffer, textures: cachedTextures, samplers: this.bindingSamplers.slice(), bindGroup };
            if (this.cachedBindingSets.length < CONFIG.maximumCachedBindingSetsPerShader) {
                this.cachedBindingSets.push(cached);
            }
            else {
                // Eviction releases only our cache reference, not resources already encoded in a pass.
                this.cachedBindingSets[this.nextBindingSetReplacement] = cached;
                this.nextBindingSetReplacement = (this.nextBindingSetReplacement + 1) %
                    CONFIG.maximumCachedBindingSetsPerShader;
            }
        }
        if (uniformBuffer !== undefined) {
            this.dynamicUniformOffset[0] = uniformOffset;
            pass.setBindGroup(CONFIG.shaderBindGroupIndex, bindGroup, this.dynamicUniformOffset);
        }
        else
            pass.setBindGroup(CONFIG.shaderBindGroupIndex, bindGroup);
        this.graphicsDevice.recordBindGroupBind();
    }
    /** @internal */
    releaseTextureBindings(texture) {
        let retainedCount = 0;
        for (let index = 0; index < this.cachedBindingSets.length; index += 1) {
            const cached = this.cachedBindingSets[index];
            if (cached === undefined)
                continue;
            let referencesTexture = false;
            for (let textureIndex = 0; textureIndex < cached.textures.length; textureIndex += 1) {
                if (cached.textures[textureIndex] === texture) {
                    referencesTexture = true;
                    break;
                }
            }
            if (!referencesTexture) {
                this.cachedBindingSets[retainedCount] = cached;
                retainedCount += 1;
            }
        }
        this.cachedBindingSets.length = retainedCount;
        this.nextBindingSetReplacement = 0;
        // Scratch bindings may also retain the last draw's disposed capture target.
        this.bindingTextures.length = 0;
        this.bindingSamplers.length = 0;
    }
    dispose() {
        if (this.disposed)
            return;
        for (let index = 0; index < this.uniformBuffers.length; index += 1) {
            this.uniformBuffers[index]?.dispose();
        }
        this.uniformBuffers.length = 0;
        this.pipelines.clear();
        this.pipelineBindings.clear();
        this.bindingLayouts.clear();
        this.uniforms.clear();
        this.textures.clear();
        this.cachedBindingSets.length = 0;
        this.bindingTextures.length = 0;
        this.bindingSamplers.length = 0;
        this.nextBindingSetReplacement = 0;
        this.graphicsDevice.unregisterShader(this);
        this.disposed = true;
    }
    allocateUniformSlice() {
        let buffer = this.uniformBuffers[this.uniformBufferIndex];
        if (buffer === undefined) {
            buffer = this.createUniformArena();
            this.uniformBuffers.push(buffer);
        }
        if (this.uniformBufferOffset + this.uniformSliceSize > buffer.byteSize) {
            this.uniformBufferIndex += 1;
            this.uniformBufferOffset = 0;
            buffer = this.uniformBuffers[this.uniformBufferIndex];
            if (buffer === undefined) {
                buffer = this.createUniformArena();
                this.uniformBuffers.push(buffer);
            }
        }
        const offset = this.uniformBufferOffset;
        this.uniformBufferOffset += this.uniformSliceSize;
        return { buffer, offset };
    }
    createUniformArena() {
        const size = Math.max(CONFIG.uniformArenaPageSize, this.uniformSliceSize);
        return new WebGpuUniformBufferResource(this.graphicsDevice, size, "GLooper shader uniform arena");
    }
    textureSampleType(texture) {
        if (texture.isDepth)
            return "depth";
        return (texture.format === "rg32float" || texture.format === "r32float" || texture.format === "rgba32float") && !this.graphicsDevice.capabilities.supportsFloat32Filtering ?
            "unfilterable-float" : "float";
    }
    resolveTexture(metadata) {
        const texture = this.parameterLayout === undefined ? this.graphicsDevice.getBoundTextureOrFallback(metadata.slot) :
            this.graphicsDevice.getBoundTexture(metadata.slot);
        if (texture === undefined)
            throw new Error(`V1 shader requires texture slot ${metadata.slot} to be bound.`);
        this.graphicsDevice.validateSampledTexture(texture);
        const declared = metadata.declaration;
        if (declared !== undefined) {
            if (texture.viewDimension !== declared.dimension)
                throw new Error(`Shader resource '${declared.name}' has the wrong view dimension.`);
            const actual = this.textureSampleType(texture);
            if ((declared.sampleType === "depth") !== (actual === "depth") || declared.sampleType === "float" && actual === "unfilterable-float") {
                throw new Error(`Shader resource '${declared.name}' has an incompatible sample type.`);
            }
        }
        return texture;
    }
    createBindingLayoutKey() {
        let key = "|bindings";
        for (let index = 0; index < this.textureNames.length; index += 1) {
            const metadata = this.textures.get(this.textureNames[index]);
            const texture = this.resolveTexture(metadata);
            key += ":" + (metadata.declaration?.sampleType ?? this.textureSampleType(texture)) + ":" +
                (metadata.declaration?.dimension ?? "2d") + ":" + (metadata.declaration?.visibility ?? CONFIG.shaderVisibilityVertexAndFragment);
        }
        return key;
    }
    getBindingLayout(key) {
        const existing = this.bindingLayouts.get(key);
        if (existing !== undefined)
            return existing;
        const entries = [];
        const visibility = CONFIG.shaderVisibilityVertexAndFragment;
        if (this.uniformByteSize > 0)
            entries.push({ binding: CONFIG.uniformBinding, visibility: this.parameterLayout?.uniformVisibility ?? visibility,
                buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: this.uniformByteSize } });
        for (let index = 0; index < this.textureNames.length; index += 1) {
            const metadata = this.textures.get(this.textureNames[index]);
            const texture = this.resolveTexture(metadata);
            const sampleType = metadata.declaration?.sampleType ?? this.textureSampleType(texture);
            const resourceVisibility = metadata.declaration?.visibility ?? visibility;
            entries.push({ binding: metadata.textureBinding, visibility: resourceVisibility,
                texture: { sampleType, viewDimension: metadata.declaration?.dimension ?? "2d", multisampled: false } });
            entries.push({ binding: metadata.samplerBinding, visibility: resourceVisibility,
                sampler: { type: sampleType === "float" ? "filtering" : "non-filtering" } });
        }
        const bindings = this.graphicsDevice.device.createBindGroupLayout({
            label: CONFIG.bindGroupLayoutLabel, entries
        });
        const pipeline = this.graphicsDevice.device.createPipelineLayout({
            label: CONFIG.pipelineLayoutLabel, bindGroupLayouts: entries.length === 0 ? [] : [bindings]
        });
        const result = { bindings, pipeline };
        this.bindingLayouts.set(key, result);
        return result;
    }
    parseMetadata(source) {
        const lines = source.split(/\r?\n/);
        let maximum = 0;
        for (let index = 0; index < lines.length; index += 1) {
            const line = lines[index]?.trim() ?? "";
            let match = /^\/\/\s*@uniform\s+(\S+)\s+(\d+)\s+(\d+)\s+(float|int)$/.exec(line);
            if (match !== null) {
                const name = match[1], offset = Number(match[2]), count = Number(match[3]);
                if (name !== undefined && Number.isInteger(offset) && Number.isInteger(count) && count > 0) {
                    const metadata = { offset, componentCount: count, integer: match[4] === "int" };
                    const existing = this.uniforms.get(name);
                    if (existing !== undefined && (existing.offset !== metadata.offset ||
                        existing.componentCount !== metadata.componentCount || existing.integer !== metadata.integer)) {
                        throw new Error(`Conflicting shader uniform metadata: '${name}'.`);
                    }
                    this.validateUniformRange(name, metadata);
                    if (existing === undefined)
                        this.uniformNames.push(name);
                    this.uniforms.set(name, metadata);
                    maximum = Math.max(maximum, offset + count);
                }
                continue;
            }
            match = /^\/\/\s*@texture\s+(\S+)\s+(\d+)\s+(\d+)$/.exec(line);
            if (match !== null) {
                const name = match[1], textureBinding = Number(match[2]), samplerBinding = Number(match[3]);
                if (name !== undefined) {
                    if (textureBinding === samplerBinding)
                        throw new Error(`Texture and sampler bindings overlap for '${name}'.`);
                    const existing = this.textures.get(name);
                    if (existing !== undefined && (existing.textureBinding !== textureBinding ||
                        existing.samplerBinding !== samplerBinding))
                        throw new Error(`Conflicting shader texture metadata: '${name}'.`);
                    if (existing === undefined) {
                        this.throwIfBindingIsUsed(name, textureBinding, samplerBinding);
                        this.textures.set(name, { textureBinding, samplerBinding, slot: 0 });
                        this.textureNames.push(name);
                    }
                }
            }
        }
        return maximum === 0 ? 0 : Math.ceil(maximum / 4) * 4;
    }
    requireUniform(name, componentCount, integer) {
        if (this.parameterLayout !== undefined) {
            const indexed = /^(.+)\[(\d+)\]$/.exec(name);
            const baseName = indexed === null ? name : indexed[1];
            const entry = this.parameterLayout.byName.get(baseName);
            if (entry === undefined)
                throw new Error(`Shader uniform not found: '${name}'.`);
            const index = indexed === null ? 0 : Number(indexed[2]);
            if (!Number.isSafeInteger(index) || index < 0 || index >= entry.info.elementCount || indexed === null && entry.info.elementCount !== 1) {
                throw new Error(`Shader array '${name}' requires an array setter or valid index.`);
            }
            const value = { offset: entry.offset + index * entry.stride, componentCount: entry.components, integer: entry.info.type === ShaderParameterType.int };
            this.validateUniformType(name, value, componentCount, integer);
            return value;
        }
        const value = this.uniforms.get(name);
        if (value !== undefined) {
            this.validateUniformType(name, value, componentCount, integer);
            return value;
        }
        const indexed = /^(.+)\[(\d+)\]$/.exec(name);
        if (indexed !== null) {
            const baseName = indexed[1];
            const elementIndex = Number(indexed[2]);
            if (baseName !== undefined && Number.isSafeInteger(elementIndex)) {
                const array = this.uniforms.get(baseName);
                const elementOffset = elementIndex * 16;
                if (array !== undefined && elementOffset + 16 <= array.componentCount) {
                    const element = { offset: array.offset + elementOffset, componentCount: 16, integer: array.integer };
                    this.validateUniformType(name, element, componentCount, integer);
                    return element;
                }
            }
        }
        throw new Error(`Shader uniform not found: '${name}'.`);
    }
    validateUniformType(name, uniform, componentCount, integer) {
        if (componentCount !== undefined && uniform.componentCount !== componentCount)
            throw new Error(`Shader uniform '${name}' does not have ${componentCount} components.`);
        if (integer !== undefined && uniform.integer !== integer)
            throw new Error(`Shader uniform '${name}' has an incompatible numeric type.`);
    }
    validateUniformRange(name, uniform) {
        if (uniform.offset < 0 || uniform.offset + uniform.componentCount >
            Math.floor(this.graphicsDevice.capabilities.maximumUniformBufferBindingSize / 4)) {
            throw new RangeError(`Shader uniform metadata is outside device limits: '${name}'.`);
        }
        for (let index = 0; index < this.uniformNames.length; index += 1) {
            const existingName = this.uniformNames[index];
            if (existingName === undefined)
                continue;
            const existing = this.uniforms.get(existingName);
            if (existing === undefined)
                continue;
            if (existingName === name)
                continue;
            const overlaps = uniform.offset < existing.offset + existing.componentCount &&
                existing.offset < uniform.offset + uniform.componentCount;
            if (overlaps)
                throw new Error(`Shader uniform metadata overlaps: '${existingName}' and '${name}'.`);
        }
    }
    throwIfBindingIsUsed(name, textureBinding, samplerBinding) {
        if (textureBinding === 0 || samplerBinding === 0)
            throw new Error(`Shader texture '${name}' overlaps the uniform binding.`);
        for (let index = 0; index < this.textureNames.length; index += 1) {
            const existingName = this.textureNames[index];
            if (existingName === undefined)
                continue;
            const existing = this.textures.get(existingName);
            if (existing === undefined)
                continue;
            if (existing.textureBinding === textureBinding || existing.textureBinding === samplerBinding ||
                existing.samplerBinding === textureBinding || existing.samplerBinding === samplerBinding) {
                throw new Error(`Shader resource bindings overlap: '${existingName}' and '${name}'.`);
            }
        }
    }
    createPipelineKey(topology, layouts) {
        let key = `${topology}:${this.graphicsDevice.activeColorFormats.join(",")}:` +
            `${this.graphicsDevice.depthBufferEnabled}:${this.graphicsDevice.blendEnabled}:` +
            `${this.graphicsDevice.hasActiveDepthAttachment}:` +
            `${this.graphicsDevice.depthBiasEnabled}:${this.graphicsDevice.depthBias}:` +
            `${this.graphicsDevice.slopeScaleDepthBias}|${this.graphicsDevice.activeDepthFormat}|${this.graphicsDevice.renderStateKey}`;
        for (let layoutIndex = 0; layoutIndex < layouts.length; layoutIndex += 1) {
            const layout = layouts[layoutIndex];
            if (layout === undefined)
                continue;
            key += `:${layout.arrayStride}:${layout.stepMode}`;
            for (let attributeIndex = 0; attributeIndex < layout.attributes.length; attributeIndex += 1) {
                const attribute = layout.attributes[attributeIndex];
                if (attribute !== undefined)
                    key += `:${attribute.shaderLocation}:${attribute.format}:${attribute.offset}`;
            }
        }
        return key;
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("WebGPU shader is disposed."); }
}
