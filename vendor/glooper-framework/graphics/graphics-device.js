import { ClearOptions } from "./clear-options.js";
import { DepthFormat } from "./depth-format.js";
import { GraphicsCapabilities } from "./graphics-capabilities.js";
import { SamplerStateCollection } from "./sampler-state-collection.js";
import { RenderTargetBinding } from "./render-target-binding.js";
export class GraphicsDevice {
    renderTargetCubes = new Set();
    targetBindings = [];
    resourceScratch = [];
    samplerStatesValue;
    occlusionQueries;
    activeOcclusionQuery;
    get graphicsCapabilities() { return GraphicsCapabilities.unsupported; }
    supportsSurfaceFormat(_format, _usage) { return false; }
    get blendState() { this.requireRenderStates(); return this.getBlendStateCore(); }
    set blendState(value) {
        this.requireRenderStates();
        if (value == null)
            throw new TypeError("blendState cannot be null.");
        this.applyBlendStateCore(value);
        value.freeze();
    }
    getBlendStateCore() { throw new Error("Render states are not supported."); }
    applyBlendStateCore(_state) { throw new Error("Render states are not supported."); }
    get depthStencilState() { this.requireRenderStates(); return this.getDepthStencilStateCore(); }
    set depthStencilState(value) {
        this.requireRenderStates();
        if (value == null)
            throw new TypeError("depthStencilState cannot be null.");
        this.applyDepthStencilStateCore(value);
        value.freeze();
    }
    getDepthStencilStateCore() { throw new Error("Render states are not supported."); }
    applyDepthStencilStateCore(_state) { throw new Error("Render states are not supported."); }
    get rasterizerState() { this.requireRenderStates(); return this.getRasterizerStateCore(); }
    set rasterizerState(value) {
        this.requireRenderStates();
        if (value == null)
            throw new TypeError("rasterizerState cannot be null.");
        this.applyRasterizerStateCore(value);
        value.freeze();
    }
    getRasterizerStateCore() { throw new Error("Render states are not supported."); }
    applyRasterizerStateCore(_state) { throw new Error("Render states are not supported."); }
    get scissorRectangle() { this.requireRenderStates(); return this.getScissorRectangleCore(); }
    set scissorRectangle(value) {
        this.requireRenderStates();
        if (value.x < 0 || value.y < 0)
            throw new RangeError("Scissor coordinates must be nonnegative.");
        this.applyScissorRectangleCore(value);
    }
    getScissorRectangleCore() { throw new Error("Scissor is not supported."); }
    applyScissorRectangleCore(_value) { throw new Error("Scissor is not supported."); }
    requireRenderStates() {
        this.throwIfDisposed();
        if (!this.graphicsCapabilities.supportsRenderStates)
            throw new Error("Extended render states are not supported.");
    }
    get samplerStates() {
        this.throwIfDisposed();
        return this.samplerStatesValue ??= new SamplerStateCollection(this);
    }
    /** @internal */
    getSamplerState(slot) {
        this.validateSamplerSlot(slot);
        return this.getSamplerStateCore(slot);
    }
    /** @internal */
    setSamplerState(slot, state) {
        this.validateSamplerSlot(slot);
        state?.validate();
        this.applySamplerStateCore(slot, state);
        state?.freeze();
    }
    validateSamplerSlot(slot) {
        this.throwIfDisposed();
        if (!this.graphicsCapabilities.supportsSamplerStates)
            throw new Error("Sampler states are not supported.");
        if (!Number.isInteger(slot) || slot < 0 || slot >= this.graphicsCapabilities.maximumCombinedTextureSlots) {
            throw new RangeError("Invalid sampler slot.");
        }
    }
    getSamplerStateCore(_slot) { throw new Error("Sampler states are not supported."); }
    applySamplerStateCore(_slot, _state) { throw new Error("Sampler states are not supported."); }
    get isBackBufferBound() {
        return this.currentRenderTargetValue === undefined && this.targetBindings.length === 0;
    }
    /** @internal */
    isRenderTargetBound(target) {
        if (target === this.currentRenderTargetValue)
            return true;
        for (let i = 0; i < this.targetBindings.length; i += 1) {
            const binding = this.targetBindings[i];
            if (binding.renderTarget === target || binding.cubeTarget === target)
                return true;
        }
        return false;
    }
    getRenderTargets(destination) {
        this.throwIfDisposed();
        const count = this.targetBindings.length || (this.currentRenderTargetValue === undefined ? 0 : 1);
        if (destination.length < count)
            throw new RangeError("Destination is too small.");
        if (this.targetBindings.length === 0 && this.currentRenderTargetValue !== undefined) {
            destination[0] = new RenderTargetBinding(this.currentRenderTargetValue);
        }
        else
            for (let i = 0; i < count; i += 1)
                destination[i] = this.targetBindings[i];
        return count;
    }
    setRenderTargetCube(target, face, mipLevel = 0) {
        this.throwIfDisposed();
        target.throwIfDisposed();
        if (target.graphicsDevice !== this)
            throw new Error("Cube belongs to another device.");
        if (!this.graphicsCapabilities.supportsRenderTargetCube)
            throw new Error("Cube rendering is not supported.");
        const binding = new RenderTargetBinding(target, face, mipLevel);
        this.setRenderTargetCubeCore(target.backendResource, face, mipLevel, Math.max(1, Math.floor(target.size / 2 ** mipLevel)));
        this.targetBindings[0] = binding;
        this.targetBindings.length = 1;
        this.currentRenderTargetValue = undefined;
    }
    setRenderTargets(bindings) {
        this.throwIfDisposed();
        if (bindings.length === 0) {
            this.setRenderTarget(undefined);
            return;
        }
        if (bindings.length === 1) {
            const binding = bindings[0];
            if (binding.renderTarget !== undefined)
                this.setRenderTarget(binding.renderTarget);
            else if (binding.cubeTarget !== undefined)
                this.setRenderTargetCube(binding.cubeTarget, binding.cubeMapFace, binding.mipLevel);
            else
                throw new Error("Invalid render target binding.");
            return;
        }
        if (!this.graphicsCapabilities.supportsMultipleRenderTargets || bindings.length > this.graphicsCapabilities.maximumRenderTargets) {
            throw new Error("The requested MRT count is not supported.");
        }
        const first = bindings[0].renderTarget;
        if (first === undefined)
            throw new Error("MRT requires only 2D targets.");
        try {
            for (let i = 0; i < bindings.length; i += 1) {
                const target = bindings[i].renderTarget;
                if (target === undefined)
                    throw new Error("MRT requires only 2D targets.");
                target.throwIfDisposed();
                if (target.graphicsDevice !== this || target.width !== first.width || target.height !== first.height) {
                    throw new Error("MRT targets must have the same device and dimensions.");
                }
                if (i > 0 && target.depthFormat !== DepthFormat.none)
                    throw new Error("Only the first MRT target may own depth.");
                for (let j = 0; j < i; j += 1) {
                    if (bindings[j].renderTarget === target)
                        throw new Error("Duplicate MRT target.");
                }
                this.resourceScratch[i] = target.backendResource;
            }
            this.resourceScratch.length = bindings.length;
            this.setRenderTargetsCore(this.resourceScratch, first.width, first.height);
            for (let i = 0; i < bindings.length; i += 1)
                this.targetBindings[i] = bindings[i];
            this.targetBindings.length = bindings.length;
            this.currentRenderTargetValue = first;
        }
        finally {
            this.resourceScratch.length = 0;
        }
    }
    clearRenderTargets(colors, clearDepth, depth, rectangle) {
        this.throwIfDisposed();
        if (!this.graphicsCapabilities.supportsRenderTargetClear)
            throw new Error("Extended clear is not supported.");
        const count = Math.max(1, this.targetBindings.length);
        if (colors.length !== count)
            throw new RangeError("One clear color per target is required.");
        for (let i = 0; i < colors.length; i += 1) {
            const c = colors[i];
            if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.z) || !Number.isFinite(c.w)) {
                throw new RangeError("Clear colors must be finite.");
            }
        }
        if (!Number.isFinite(depth) || depth < 0 || depth > 1)
            throw new RangeError("Invalid clear depth.");
        const cube = this.targetBindings[0]?.cubeTarget;
        const targetDepth = this.currentRenderTargetValue?.depthFormat ?? cube?.depthFormat ?? DepthFormat.depth24;
        if (clearDepth && targetDepth === DepthFormat.none)
            throw new Error("Target has no depth attachment.");
        if (rectangle !== undefined) {
            if (rectangle.x < 0 || rectangle.y < 0)
                throw new RangeError("Invalid clear rectangle.");
            const size = cube === undefined ? 0 : Math.max(1, Math.floor(cube.size / 2 ** this.targetBindings[0].mipLevel));
            const width = this.currentRenderTargetValue?.width ?? size;
            const height = this.currentRenderTargetValue?.height ?? size;
            if (!this.isBackBufferBound && (rectangle.right > width || rectangle.bottom > height)) {
                throw new RangeError("Clear rectangle exceeds the attachment bounds.");
            }
            if (rectangle.isEmpty)
                return;
        }
        this.clearRenderTargetsCore(colors, clearDepth, depth, rectangle);
    }
    copyDepth(source, destination) {
        this.throwIfDisposed();
        source.throwIfDisposed();
        destination.throwIfDisposed();
        if (!this.graphicsCapabilities.supportsDepthCopy)
            throw new Error("Depth copying is not supported.");
        if (source === destination || source.graphicsDevice !== this || destination.graphicsDevice !== this ||
            source.width !== destination.width || source.height !== destination.height ||
            source.depthFormat !== DepthFormat.depth24 || destination.depthFormat !== DepthFormat.depth24) {
            throw new Error("Depth copy requires distinct, equally sized depth targets on this device.");
        }
        if (this.isRenderTargetBound(source) || this.isRenderTargetBound(destination)) {
            throw new Error("Depth-copy targets must not be bound for rendering.");
        }
        this.copyDepthCore(source.backendResource, destination.backendResource, source.width, source.height);
    }
    setRenderTargetsCore(_targets, _width, _height) {
        throw new Error("Multiple render targets are not supported.");
    }
    setRenderTargetCubeCore(_target, _face, _mipLevel, _size) {
        throw new Error("Cube rendering is not supported.");
    }
    clearRenderTargetsCore(_colors, _clearDepth, _depth, _rectangle) {
        throw new Error("Extended clear is not supported.");
    }
    copyDepthCore(_source, _destination, _width, _height) {
        throw new Error("Depth copying is not supported.");
    }
    createTextureDataResource(_width, _height, _mipMap, _format) {
        this.validateResourceCreation();
        throw new Error("Typed texture data is not supported.");
    }
    createTextureCubeResource(_size, _mipMap, _format) {
        this.validateResourceCreation();
        throw new Error("Cube textures are not supported.");
    }
    createRenderTargetCubeResource(_size, _mipMap, _format, _depth) {
        this.validateResourceCreation();
        throw new Error("Cube rendering is not supported.");
    }
    createOcclusionQueryResource() {
        this.validateResourceCreation();
        throw new Error("Occlusion queries are not supported.");
    }
    /** @internal */
    validateResourceCreation() {
        this.throwIfDisposed();
        if (this.disposing)
            throw new Error("Resources cannot be created during device disposal.");
    }
    /** @internal */
    validateResourceAccess() { this.throwIfDisposed(); this.validateDisposalAccess(); }
    /** @internal */
    registerRenderTargetCube(target) {
        this.validateResourceCreation();
        if (target.graphicsDevice !== this || this.renderTargetCubes.has(target))
            throw new Error("Invalid cube target registration.");
        this.renderTargetCubes.add(target);
    }
    /** @internal */
    unregisterRenderTargetCube(target) { this.renderTargetCubes.delete(target); }
    /** @internal */
    registerOcclusionQuery(query) {
        this.validateResourceCreation();
        if (query.graphicsDevice !== this)
            throw new Error("Query belongs to another device.");
        const queries = this.occlusionQueries ??= new Set();
        if (queries.has(query))
            throw new Error("Query is already registered.");
        queries.add(query);
    }
    /** @internal */
    unregisterOcclusionQuery(query) {
        this.occlusionQueries?.delete(query);
        this.releaseOcclusionQuery(query);
    }
    /** @internal */
    acquireOcclusionQuery(query) {
        this.validateResourceAccess();
        if (this.disposing || !this.occlusionQueries?.has(query))
            throw new Error("Cannot begin this query.");
        if (this.activeOcclusionQuery !== undefined)
            throw new Error("Another occlusion query is active.");
        this.activeOcclusionQuery = query;
    }
    /** @internal */
    releaseOcclusionQuery(query) {
        if (this.activeOcclusionQuery === query)
            this.activeOcclusionQuery = undefined;
    }
    renderTargets = new Set();
    currentRenderTargetValue;
    disposing = false;
    disposed = false;
    get supportsInstancedDrawing() { return false; }
    get supportsIndexedBatchDrawing() { return false; }
    get maximumVertexAttributes() { return 0; }
    get currentRenderTarget() {
        return this.currentRenderTargetValue;
    }
    drawIndexedPrimitivesInstanced(_primitiveType, _baseVertex, _minVertexIndex, _numVertices, _startIndex, _primitiveCount, _instanceCount) {
        this.throwIfDisposed();
        throw new Error("Instanced drawing is not supported by this graphics backend.");
    }
    drawIndexedPrimitivesBatch(_primitiveType, _indexCounts, _indexOffsetsInBytes, _drawCount) {
        this.throwIfDisposed();
        throw new Error("Batched indexed drawing is not supported by this backend.");
    }
    setRenderTarget(renderTarget) {
        this.throwIfDisposed();
        renderTarget?.throwIfDisposed();
        if (renderTarget !== undefined && renderTarget.graphicsDevice !== this) {
            throw new Error("RenderTarget2D belongs to a different GraphicsDevice.");
        }
        this.setRenderTargetResource(renderTarget?.backendResource, renderTarget?.width ?? 0, renderTarget?.height ?? 0);
        this.currentRenderTargetValue = renderTarget;
        this.targetBindings.length = 0;
    }
    createInstanceBufferResource(_instanceCapacity, _instanceStride) {
        this.throwIfDisposed();
        throw new Error("Instance buffers are not supported by this graphics backend.");
    }
    /** @internal */
    registerRenderTarget(renderTarget) {
        if (renderTarget === undefined || renderTarget === null) {
            throw new TypeError("renderTarget cannot be null.");
        }
        this.throwIfDisposed();
        if (this.disposing) {
            throw new Error("Graphics resources cannot be created while the device is disposing.");
        }
        if (this.renderTargets.has(renderTarget)) {
            throw new Error("RenderTarget2D is already registered.");
        }
        this.renderTargets.add(renderTarget);
    }
    /** @internal */
    unregisterRenderTarget(renderTarget) {
        if (renderTarget === undefined || renderTarget === null) {
            throw new TypeError("renderTarget cannot be null.");
        }
        this.renderTargets.delete(renderTarget);
    }
    dispose() {
        if (this.disposed || this.disposing)
            return;
        this.validateDisposalAccess();
        this.disposing = true;
        const cleanupErrors = [];
        try {
            const queries = this.occlusionQueries === undefined ? [] : Array.from(this.occlusionQueries);
            for (let index = 0; index < queries.length; index += 1) {
                try {
                    queries[index].dispose();
                }
                catch (error) {
                    cleanupErrors.push(error);
                }
            }
            const renderTargets = Array.from(this.renderTargets);
            for (let index = 0; index < renderTargets.length; index += 1) {
                try {
                    renderTargets[index].dispose();
                }
                catch (error) {
                    cleanupErrors.push(error);
                }
            }
            const cubes = Array.from(this.renderTargetCubes);
            for (let index = 0; index < cubes.length; index += 1) {
                try {
                    cubes[index].dispose();
                }
                catch (error) {
                    cleanupErrors.push(error);
                }
            }
            try {
                this.disposeCore();
            }
            catch (error) {
                cleanupErrors.push(error);
            }
        }
        finally {
            this.renderTargets.clear();
            this.renderTargetCubes.clear();
            this.occlusionQueries?.clear();
            this.activeOcclusionQuery = undefined;
            this.targetBindings.length = 0;
            this.resourceScratch.length = 0;
            this.currentRenderTargetValue = undefined;
            this.disposing = false;
            this.disposed = true;
        }
        if (cleanupErrors.length > 0) {
            throw new AggregateError(cleanupErrors, "One or more graphics resources failed to dispose.");
        }
    }
    validateDisposalAccess() { }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error(`${this.constructor.name} has been disposed.`);
        }
    }
}
