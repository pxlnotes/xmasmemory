import { Color, GraphicsDevice, GraphicsCapabilities, BlendState, DepthStencilState, RasterizerState, SamplerState, Rectangle, Vector4, ColorWriteChannels, PrimitiveType, Viewport, GraphicsFrameStatistics, ClearOptions, DepthFormat, SurfaceFormat, } from "@glooper/framework";
import { WEBGPU_LEGACY_ALPHA_BLEND, WebGpuSamplerCache, webGpuBlendIsOpaque, webGpuRenderStateKey } from "./webgpu-render-states.js";
import { webGpuSupportsSurfaceUsage } from "./webgpu-surface-formats.js";
import { WebGpuTextureDataResource, WebGpuTextureCubeResource } from "./webgpu-typed-texture-resource.js";
import { WebGpuMipmapGenerator } from "./webgpu-mipmap-generator.js";
import { WebGpuGraphicsOptions } from "../../webgpu-graphics-options.js";
import { WebGpuRenderTargetCubeResource } from "./webgpu-render-target-cube-resource.js";
import { WebGpuClearRenderer } from "./webgpu-clear-renderer.js";
import { WebGpuOcclusionQueryResource } from "./webgpu-occlusion-query-resource.js";
import { WebGpuSpriteBatchResource } from "./webgpu-sprite-batch-resource.js";
import { WEBGPU_RENDER_CONFIG } from "./webgpu-render-config.js";
import { WebGpuShaderResource } from "./webgpu-shader-resource.js";
import { WebGpuVertexArrayResource } from "./webgpu-vertex-array-resource.js";
import { WebGpuVertexBufferResource } from "./webgpu-vertex-buffer-resource.js";
import { WebGpuIndexBufferResource } from "./webgpu-index-buffer-resource.js";
import { WebGpuInstanceBufferResource } from "./webgpu-instance-buffer-resource.js";
import { WebGpuTextureResource } from "./webgpu-texture-resource.js";
import { WebGpuRenderTargetResource } from "./webgpu-render-target-resource.js";
import { WebGpuDeviceDiagnostics } from "./webgpu-device-diagnostics.js";
import { WebGpuGpuFrameTimer } from "./webgpu-gpu-frame-timer.js";
import { WebGpuDriverStateStatistics, } from "./webgpu-driver-state-statistics.js";
export class WebGpuGraphicsDevice extends GraphicsDevice {
    webGpu;
    graphicsOptions;
    clearColorValue = Color.cornflowerBlue;
    commandEncoder;
    renderPass;
    shader;
    vertexArray;
    vertexBuffer;
    indexBuffer;
    instanceBuffer;
    retiredInstanceSnapshots = [];
    retiredResources = [];
    activeQuery;
    pendingQueries = [];
    viewportValue = new Viewport(0, 0, 1, 1);
    backBufferViewportValue = new Viewport(0, 0, 1, 1);
    depthBufferEnabledValue = true;
    blendEnabledValue = true;
    depthBiasEnabledValue = false;
    slopeScaleDepthBiasValue = 0;
    depthBiasValue = 0;
    blendStateValue = WEBGPU_LEGACY_ALPHA_BLEND;
    depthStateValue = DepthStencilState.default;
    rasterStateValue = RasterizerState.cullNone;
    scissorValue = Rectangle.empty;
    samplerStateValues = [];
    samplerCache;
    graphicsCapabilitiesValue;
    mipmapGenerator;
    clearRenderer;
    legacyClearColors = [];
    renderStateKeyValue = webGpuRenderStateKey(this.blendStateValue, this.depthStateValue, this.rasterStateValue);
    textureBindings = [];
    activeRenderTarget;
    activeTargets = [];
    activeCube;
    activeCubeColorView;
    activeCubeDepthView;
    activeCubeSize = 0;
    colorFormats = [];
    backBufferDepthTexture;
    backBufferDepthView;
    backBufferWidth = 1;
    backBufferHeight = 1;
    defaultAttributeBuffer;
    defaultAttributeCapacity = 1;
    fallbackTexture;
    shaders = [];
    frameNumber = 0;
    currentDrawCount = 0;
    currentTriangleCount = 0;
    currentLineCount = 0;
    frameStartedMilliseconds = 0;
    lastCpuFrameDurationMilliseconds = 0;
    lastFrameStatistics;
    gpuFrameTimer;
    currentPipelineBindCount = 0;
    currentTextureBindCount = 0;
    currentVertexArrayBindCount = 0;
    currentUniformUploadCount = 0;
    currentInstanceBufferUploadCount = 0;
    currentInstanceBufferUploadByteCount = 0;
    currentBindGroupBindCount = 0;
    currentIndexedBatchCount = 0;
    currentIndexedBatchDrawCallCount = 0;
    pendingFrameCount = 0;
    frameCompletionError;
    submissionTrackingDisposed = false;
    /** @internal Checked before the browser loop runs update/draw, not after encoding. */
    get hasFrameCapacity() {
        this.throwIfDisposed();
        this.webGpu.throwIfDeviceLost();
        if (this.frameCompletionError !== undefined)
            throw this.frameCompletionError;
        return this.pendingFrameCount < WEBGPU_RENDER_CONFIG.maximumPendingFrames;
    }
    trackSubmittedFrame() {
        this.pendingFrameCount += 1;
        void this.device.queue.onSubmittedWorkDone().then(() => {
            if (!this.submissionTrackingDisposed)
                this.pendingFrameCount -= 1;
        }, (error) => {
            if (this.submissionTrackingDisposed)
                return;
            this.pendingFrameCount -= 1;
            this.frameCompletionError = error instanceof Error ? error :
                new Error("WebGPU queue completion failed: " + String(error));
        });
    }
    constructor(webGpu, graphicsOptions = new WebGpuGraphicsOptions()) {
        super();
        this.webGpu = webGpu;
        this.graphicsOptions = graphicsOptions;
        this.samplerCache = new WebGpuSamplerCache(this.device);
        const limits = this.device.limits;
        this.graphicsCapabilitiesValue = new GraphicsCapabilities({ supportsRenderStates: true, supportsSamplerStates: true,
            supportsShaderParameterArrays: true, supportsTextureData: true, supportsTextureCube: true,
            supportsMultipleRenderTargets: true, supportsRenderTargetCube: true, supportsRenderTargetClear: true,
            supportsOcclusionQueries: true,
            supportsDepthCopy: graphicsOptions.copyableDepthTargets, maximumRenderTargets: limits.maxColorAttachments,
            maximumVertexTextureSlots: limits.maxSampledTexturesPerShaderStage,
            maximumFragmentTextureSlots: limits.maxSampledTexturesPerShaderStage,
            maximumCombinedTextureSlots: Math.min(16, limits.maxSampledTexturesPerShaderStage, limits.maxSamplersPerShaderStage),
            maximumTexture2DSize: limits.maxTextureDimension2D,
            maximumCubeMapSize: limits.maxTextureDimension2D,
            maximumVertexUniformComponents: Math.floor(limits.maxUniformBufferBindingSize / 4),
            maximumFragmentUniformComponents: Math.floor(limits.maxUniformBufferBindingSize / 4) });
        const defaults = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1, 1]);
        this.defaultAttributeBuffer = this.device.createBuffer({ label: "GLooper default attributes",
            size: defaults.byteLength, usage: WEBGPU_RENDER_CONFIG.bufferUsageVertex |
                WEBGPU_RENDER_CONFIG.bufferUsageCopyDestination });
        this.device.queue.writeBuffer(this.defaultAttributeBuffer, 0, defaults);
        this.fallbackTexture = WebGpuTextureResource.createColor(this, 1, 1, new Uint8Array([255, 255, 255, 255]));
        this.gpuFrameTimer = new WebGpuGpuFrameTimer(this);
        this.resize(webGpu.canvas.width, webGpu.canvas.height);
    }
    /** @internal */
    get device() {
        return this.webGpu.device;
    }
    /** @internal */
    get presentationFormat() {
        return this.webGpu.format;
    }
    get capabilities() { return this.webGpu.capabilities; }
    get copyableDepthTargets() { return this.graphicsOptions.copyableDepthTargets; }
    async createSpriteBatchResource(_content, maximumSpritesPerSubmission) {
        this.validateResourceCreation();
        return new WebGpuSpriteBatchResource(this, maximumSpritesPerSubmission);
    }
    createOcclusionQueryResource() {
        this.validateResourceCreation();
        return new WebGpuOcclusionQueryResource(this);
    }
    beginOcclusionQuery(query) {
        if (this.commandEncoder === undefined || this.renderPass === undefined)
            throw new Error("Occlusion query requires an active render pass.");
        this.requireNoActiveQuery();
        this.renderPass.end();
        this.renderPass = undefined;
        this.activeQuery = query;
        this.startRenderPass("load", false);
        this.renderPass.beginOcclusionQuery(0);
    }
    endOcclusionQuery(query, resolve, readback) {
        if (this.activeQuery !== query || this.renderPass === undefined || this.commandEncoder === undefined)
            throw new Error("Occlusion query ownership mismatch.");
        this.renderPass.endOcclusionQuery();
        this.renderPass.end();
        this.renderPass = undefined;
        this.activeQuery = undefined;
        this.commandEncoder.resolveQuerySet(query.querySet, 0, 1, resolve, 0);
        this.commandEncoder.copyBufferToBuffer(resolve, 0, readback, 0, 8);
        this.pendingQueries.push(query);
        this.startRenderPass("load", false);
    }
    requireNoActiveQuery() {
        if (this.activeQuery !== undefined)
            throw new Error("End the active occlusion query before changing render passes.");
    }
    get renderWidth() { return this.activeCube !== undefined ? this.activeCubeSize : this.activeRenderTarget?.width ?? this.backBufferWidth; }
    get renderHeight() { return this.activeCube !== undefined ? this.activeCubeSize : this.activeRenderTarget?.height ?? this.backBufferHeight; }
    get activeColorFormats() { return this.colorFormats; }
    createRenderTargetCubeResource(size, mipMap, format, depth) {
        this.validateResourceCreation();
        return new WebGpuRenderTargetCubeResource(this, size, mipMap, format, depth);
    }
    get graphicsCapabilities() { return this.graphicsCapabilitiesValue; }
    supportsSurfaceFormat(format, usage) {
        return webGpuSupportsSurfaceUsage(this.device, format, usage);
    }
    createTextureDataResource(width, height, mipMap, format) {
        this.validateResourceCreation();
        return WebGpuTextureDataResource.create(this, width, height, mipMap, format);
    }
    createTextureCubeResource(size, mipMap, format) {
        this.validateResourceCreation();
        return WebGpuTextureCubeResource.create(this, size, mipMap, format);
    }
    /** @internal Encode mutations in-order with existing draws, without submitting/waiting per operation. */
    encodeTextureOperation(operation) {
        this.validateResourceAccess();
        this.requireNoActiveQuery();
        const active = this.commandEncoder;
        if (active === undefined) {
            const encoder = this.device.createCommandEncoder({ label: "GLooper texture transfer" });
            operation(encoder);
            this.device.queue.submit([encoder.finish()]);
            return;
        }
        this.renderPass?.end();
        this.renderPass = undefined;
        try {
            operation(active);
        }
        finally {
            this.startRenderPass("load", false);
        }
    }
    uploadTextureData(texture, layer, level, width, height, bytesPerPixel, data) {
        const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        const destination = { texture, mipLevel: level, origin: { x: 0, y: 0, z: layer } };
        if (this.commandEncoder === undefined) {
            this.device.queue.writeTexture(destination, bytes, { bytesPerRow: width * bytesPerPixel, rowsPerImage: height }, { width, height });
            return;
        }
        const rowBytes = width * bytesPerPixel, stride = Math.ceil(rowBytes / 256) * 256;
        const staging = this.device.createBuffer({ label: "GLooper texture upload", size: stride * height, mappedAtCreation: true,
            usage: WEBGPU_RENDER_CONFIG.bufferUsageCopySource });
        const mapped = new Uint8Array(staging.getMappedRange());
        for (let y = 0; y < height; y += 1)
            mapped.set(bytes.subarray(y * rowBytes, (y + 1) * rowBytes), y * stride);
        staging.unmap();
        this.encodeTextureOperation(encoder => encoder.copyBufferToTexture({ buffer: staging, bytesPerRow: stride, rowsPerImage: height }, destination, { width, height }));
        this.releaseInstanceSnapshot(staging);
    }
    generateTextureMipmaps(texture, format, levels, layers) {
        this.mipmapGenerator ??= new WebGpuMipmapGenerator(this);
        this.mipmapGenerator.generate(texture, format, levels, layers);
    }
    get renderStateKey() { return this.renderStateKeyValue; }
    get activeDepthFormat() {
        return this.activeCube !== undefined ? WEBGPU_RENDER_CONFIG.copyableDepthFormat : this.activeRenderTarget?.depthGpuFormat ?? WEBGPU_RENDER_CONFIG.depthStencilFormat;
    }
    get activeDepthView() {
        return this.activeCube !== undefined ? this.activeCubeDepthView : this.activeRenderTarget === undefined ? this.backBufferDepthView : this.activeRenderTarget.depthView;
    }
    getColorAttachmentViews() {
        if (this.activeCubeColorView !== undefined)
            return [this.activeCubeColorView];
        if (this.activeTargets.length === 0)
            return [this.webGpu.context.getCurrentTexture().createView()];
        const views = [];
        for (let i = 0; i < this.activeTargets.length; i += 1)
            views.push(this.activeTargets[i].colorView);
        return views;
    }
    getBlendStateCore() { return this.blendStateValue; }
    applyBlendStateCore(state) {
        this.blendStateValue = state;
        this.blendEnabledValue = !webGpuBlendIsOpaque(state);
        this.updateRenderStateKey();
    }
    getDepthStencilStateCore() { return this.depthStateValue; }
    applyDepthStencilStateCore(state) {
        this.depthStateValue = state;
        this.depthBufferEnabledValue = state.depthBufferEnable;
        this.updateRenderStateKey();
    }
    getRasterizerStateCore() { return this.rasterStateValue; }
    applyRasterizerStateCore(state) {
        this.rasterStateValue = state;
        this.depthBiasEnabledValue = state.depthBiasEnable;
        this.depthBiasValue = state.depthBias;
        this.slopeScaleDepthBiasValue = state.slopeScaleDepthBias;
        this.updateRenderStateKey();
        if (this.renderPass !== undefined)
            this.applyScissor(this.renderPass);
    }
    getScissorRectangleCore() { return this.scissorValue; }
    applyScissorRectangleCore(value) {
        this.scissorValue = value;
        if (this.renderPass !== undefined)
            this.applyScissor(this.renderPass);
    }
    getSamplerStateCore(slot) { return this.samplerStateValues[slot]; }
    applySamplerStateCore(slot, state) {
        if (state !== undefined)
            this.samplerCache.get(state, "float");
        this.samplerStateValues[slot] = state;
    }
    getTextureSampler(slot, texture, sampleType) {
        const state = this.samplerStateValues[slot];
        return state === undefined ? (sampleType === "float" ? texture.sampler : this.samplerCache.get(SamplerState.pointClamp, sampleType)) : this.samplerCache.get(state, sampleType);
    }
    updateRenderStateKey() {
        this.renderStateKeyValue = webGpuRenderStateKey(this.blendStateValue, this.depthStateValue, this.rasterStateValue);
    }
    updateLegacyRasterState() {
        const state = new RasterizerState();
        state.cullMode = this.rasterStateValue.cullMode;
        state.scissorTestEnable = this.rasterStateValue.scissorTestEnable;
        state.depthBiasEnable = this.depthBiasEnabledValue;
        state.depthBias = this.depthBiasValue;
        state.slopeScaleDepthBias = this.slopeScaleDepthBiasValue;
        state.freeze();
        this.rasterStateValue = state;
        this.updateRenderStateKey();
    }
    /** @internal Frame generation used only by instance-buffer snapshot ownership. */
    get instanceUploadEpoch() { return this.frameNumber; }
    /** @internal Keep encoded draw references alive until submission (or frame discard). */
    releaseInstanceSnapshot(buffer) {
        if (this.commandEncoder !== undefined)
            this.retiredInstanceSnapshots.push(buffer);
        else
            this.retireGpuResource(buffer);
    }
    /** @internal Explicit disposal must not invalidate work that has not completed on the queue. */
    retireGpuResource(resource) {
        if (this.commandEncoder !== undefined) {
            this.retiredResources.push(resource);
            return;
        }
        void this.device.queue.onSubmittedWorkDone().then(() => resource.destroy(), () => resource.destroy());
    }
    releaseRetiredInstanceSnapshots() {
        const pending = this.retiredResources.splice(0);
        for (let index = 0; index < this.retiredInstanceSnapshots.length; index += 1)
            pending.push(this.retiredInstanceSnapshots[index]);
        this.retiredInstanceSnapshots.length = 0;
        if (pending.length === 0)
            return;
        const release = () => { for (let i = 0; i < pending.length; i += 1)
            pending[i].destroy(); };
        void this.device.queue.onSubmittedWorkDone().then(release, release);
    }
    /** @internal */
    get activeColorFormat() {
        return this.activeCube?.colorTextureResource.format ?? this.activeRenderTarget?.colorFormat ?? this.presentationFormat;
    }
    /** @internal */
    get isActiveColorFormatBlendable() {
        for (let i = 0; i < this.colorFormats.length; i += 1)
            if (!this.isColorFormatBlendable(this.colorFormats[i]))
                return false;
        return true;
    }
    isColorFormatBlendable(format) {
        return format !== "rg32float" && format !== "r32float" && format !== "rgba32float" || this.device.features.has("float32-blendable");
    }
    /** @internal */
    get hasActiveDepthAttachment() {
        return this.activeDepthView !== undefined;
    }
    /** @internal */
    get boundVertexBuffer() {
        return this.vertexBuffer;
    }
    /** @internal */
    getMissingAttributeBuffer(instanceCount) {
        this.validateNonNegativeInt32(instanceCount, "instanceCount");
        if (instanceCount <= this.defaultAttributeCapacity)
            return this.defaultAttributeBuffer;
        const valuesPerInstance = 9;
        const maximumCapacity = Math.floor(this.capabilities.maximumBufferSize /
            (valuesPerInstance * Float32Array.BYTES_PER_ELEMENT));
        if (instanceCount > maximumCapacity)
            throw new RangeError("Default vertex attribute buffer exceeds the WebGPU device limit.");
        let capacity = this.defaultAttributeCapacity;
        while (capacity < instanceCount)
            capacity = Math.min(maximumCapacity, capacity * 2);
        const values = new Float32Array(capacity * valuesPerInstance);
        for (let instanceIndex = 0; instanceIndex < capacity; instanceIndex += 1) {
            const offset = instanceIndex * valuesPerInstance;
            values[offset + 2] = 1;
            values[offset + 5] = 1;
            values[offset + 6] = 1;
            values[offset + 7] = 1;
            values[offset + 8] = 1;
        }
        const byteLength = values.byteLength;
        if (byteLength > this.capabilities.maximumBufferSize)
            throw new RangeError("Default vertex attribute buffer exceeds the WebGPU device limit.");
        const replacement = this.device.createBuffer({ label: "GLooper default attributes",
            size: byteLength, usage: WEBGPU_RENDER_CONFIG.bufferUsageVertex |
                WEBGPU_RENDER_CONFIG.bufferUsageCopyDestination });
        this.device.queue.writeBuffer(replacement, 0, values);
        this.retireGpuResource(this.defaultAttributeBuffer);
        this.defaultAttributeBuffer = replacement;
        this.defaultAttributeCapacity = capacity;
        return replacement;
    }
    get clearColor() {
        return this.clearColorValue;
    }
    set clearColor(value) {
        if (value === undefined || value === null)
            throw new TypeError("clearColor cannot be null.");
        this.clearColorValue = value;
    }
    get viewport() { return this.viewportValue.clone(); }
    set viewport(value) {
        if (value === undefined || value === null)
            throw new TypeError("viewport cannot be null.");
        this.viewportValue = value.clone();
        if (this.activeRenderTarget === undefined && this.activeCube === undefined)
            this.backBufferViewportValue = value.clone();
        if (this.renderPass !== undefined)
            this.applyViewport(this.renderPass);
    }
    get depthBufferEnabled() { return this.depthBufferEnabledValue; }
    set depthBufferEnabled(value) {
        this.applyDepthStencilStateCore(value ? DepthStencilState.default : DepthStencilState.none);
    }
    get blendEnabled() { return this.blendEnabledValue; }
    set blendEnabled(value) { this.applyBlendStateCore(value ? WEBGPU_LEGACY_ALPHA_BLEND : BlendState.opaque); }
    get depthBiasEnabled() { return this.depthBiasEnabledValue; }
    set depthBiasEnabled(value) {
        if (this.depthBiasEnabledValue === value)
            return;
        this.depthBiasEnabledValue = value;
        this.updateLegacyRasterState();
    }
    get slopeScaleDepthBias() { return this.slopeScaleDepthBiasValue; }
    set slopeScaleDepthBias(value) {
        if (!Number.isFinite(value))
            throw new RangeError("slopeScaleDepthBias must be finite.");
        if (this.slopeScaleDepthBiasValue === Math.fround(value))
            return;
        this.slopeScaleDepthBiasValue = Math.fround(value);
        this.updateLegacyRasterState();
    }
    get depthBias() { return this.depthBiasValue; }
    set depthBias(value) {
        if (!Number.isFinite(value))
            throw new RangeError("depthBias must be finite.");
        if (this.depthBiasValue === Math.fround(value))
            return;
        this.depthBiasValue = Math.fround(value);
        this.updateLegacyRasterState();
    }
    beginFrame() {
        this.throwIfDisposed();
        this.webGpu.throwIfDeviceLost();
        if (this.renderPass !== undefined || this.commandEncoder !== undefined) {
            throw new Error("A WebGPU frame is already active.");
        }
        this.frameNumber += 1;
        this.currentDrawCount = 0;
        this.currentTriangleCount = 0;
        this.currentLineCount = 0;
        this.frameStartedMilliseconds = performance.now();
        this.currentPipelineBindCount = 0;
        this.currentTextureBindCount = 0;
        this.currentVertexArrayBindCount = 0;
        this.currentUniformUploadCount = 0;
        this.currentInstanceBufferUploadCount = 0;
        this.currentInstanceBufferUploadByteCount = 0;
        this.currentBindGroupBindCount = 0;
        this.currentIndexedBatchCount = 0;
        this.currentIndexedBatchDrawCallCount = 0;
        for (let index = 0; index < this.shaders.length; index += 1)
            this.shaders[index]?.beginFrame();
        this.gpuFrameTimer.beginFrame(this.frameNumber);
        this.setRenderTarget(undefined);
        try {
            this.commandEncoder = this.webGpu.device.createCommandEncoder({
                label: "GLooper frame command encoder",
            });
            this.startRenderPass("clear", true, 1, true, 0, this.clearColorValue);
        }
        catch (error) {
            this.renderPass = undefined;
            this.commandEncoder = undefined;
            throw error;
        }
    }
    endFrame() {
        this.throwIfDisposed();
        this.requireNoActiveQuery();
        const renderPass = this.renderPass;
        const commandEncoder = this.commandEncoder;
        if (renderPass === undefined || commandEncoder === undefined)
            return;
        try {
            renderPass.end();
            const timingSlot = this.gpuFrameTimer.resolve(commandEncoder);
            this.webGpu.device.queue.submit([commandEncoder.finish()]);
            this.trackSubmittedFrame();
            for (let i = 0; i < this.pendingQueries.length; i += 1)
                this.pendingQueries[i].collectAfterSubmit();
            this.pendingQueries.length = 0;
            this.gpuFrameTimer.collectAfterSubmit(timingSlot);
            this.lastCpuFrameDurationMilliseconds = performance.now() - this.frameStartedMilliseconds;
            this.lastFrameStatistics = new GraphicsFrameStatistics(this.frameNumber, this.currentDrawCount, this.currentTriangleCount, this.currentLineCount);
        }
        finally {
            this.renderPass = undefined;
            this.commandEncoder = undefined;
            this.releaseRetiredInstanceSnapshots();
        }
    }
    resize(_width, _height) {
        this.throwIfDisposed();
        if (this.commandEncoder !== undefined)
            throw new Error("Resize must occur between frames.");
        if (!Number.isInteger(_width) || !Number.isInteger(_height) || _width <= 0 || _height <= 0) {
            throw new RangeError("WebGPU viewport dimensions must be positive integers.");
        }
        this.webGpu.configure();
        this.backBufferWidth = _width;
        this.backBufferHeight = _height;
        if (this.backBufferDepthTexture !== undefined)
            this.retireGpuResource(this.backBufferDepthTexture);
        this.backBufferDepthTexture = this.device.createTexture({ label: "GLooper backbuffer depth",
            size: { width: _width, height: _height, depthOrArrayLayers: 1 },
            format: WEBGPU_RENDER_CONFIG.depthStencilFormat,
            usage: WEBGPU_RENDER_CONFIG.textureUsageRenderAttachment });
        this.backBufferDepthView = this.backBufferDepthTexture.createView();
        this.backBufferViewportValue = new Viewport(0, 0, _width, _height);
        if (this.activeRenderTarget === undefined && this.activeCube === undefined) {
            this.colorFormats[0] = this.presentationFormat;
            this.colorFormats.length = 1;
            this.viewportValue = this.backBufferViewportValue.clone();
            if (this.renderPass !== undefined)
                this.applyViewport(this.renderPass);
        }
    }
    get maximumVertexAttributes() {
        return this.webGpu.capabilities.maximumVertexAttributes;
    }
    drawPrimitives(primitiveType, vertexStart, primitiveCount) {
        this.throwIfDisposed();
        this.validateNonNegativeInt32(vertexStart, "vertexStart");
        this.validatePrimitiveCount(primitiveType, primitiveCount);
        const renderPass = this.renderPass;
        const shader = this.shader;
        const vertexArray = this.vertexArray;
        if (renderPass === undefined) {
            throw new Error("DrawPrimitives requires an active WebGPU frame.");
        }
        if (shader === undefined) {
            throw new Error("DrawPrimitives requires an active shader.");
        }
        if (vertexArray === undefined) {
            throw new Error("DrawPrimitives requires an active vertex array.");
        }
        const pipeline = shader.getPipeline(primitiveType, vertexArray);
        renderPass.setPipeline(pipeline);
        this.currentPipelineBindCount += 1;
        vertexArray.bindBuffers(renderPass, 1);
        shader.applyBindings(pipeline, renderPass);
        renderPass.draw(this.getVerticesPerPrimitive(primitiveType) * primitiveCount, 1, vertexStart, 0);
        this.recordDraw(primitiveType, primitiveCount, 1);
    }
    drawIndexedPrimitives(primitiveType, baseVertex, minVertexIndex, numVertices, startIndex, primitiveCount) {
        this.validateIndexedDrawArguments(primitiveType, baseVertex, minVertexIndex, numVertices, startIndex, primitiveCount);
        this.drawIndexed(primitiveType, baseVertex, startIndex, primitiveCount, 1);
    }
    drawIndexedPrimitivesInstanced(primitiveType, baseVertex, minVertexIndex, numVertices, startIndex, primitiveCount, instanceCount) {
        this.validateIndexedDrawArguments(primitiveType, baseVertex, minVertexIndex, numVertices, startIndex, primitiveCount);
        this.validateNonNegativeInt32(instanceCount, "instanceCount");
        if (instanceCount === 0)
            return;
        this.drawIndexed(primitiveType, baseVertex, startIndex, primitiveCount, instanceCount);
    }
    get supportsIndexedBatchDrawing() { return true; }
    drawIndexedPrimitivesBatch(primitiveType, indexCounts, indexOffsetsInBytes, drawCount) {
        this.throwIfDisposed();
        if (indexCounts === undefined || indexCounts === null ||
            indexOffsetsInBytes === undefined || indexOffsetsInBytes === null) {
            throw new TypeError("Batch counts and offsets cannot be null.");
        }
        this.validateNonNegativeInt32(drawCount, "drawCount");
        if (drawCount > indexCounts.length || drawCount > indexOffsetsInBytes.length) {
            throw new RangeError("drawCount exceeds the batch arrays.");
        }
        const indicesPerPrimitive = this.getVerticesPerPrimitive(primitiveType);
        const indexSize = Uint32Array.BYTES_PER_ELEMENT;
        let primitiveCount = 0;
        // Validate the entire prefix before encoding anything: no partial batch on error.
        for (let index = 0; index < drawCount; index += 1) {
            const count = indexCounts[index], offset = indexOffsetsInBytes[index];
            if (count === undefined || count < 0 || count % indicesPerPrimitive !== 0) {
                throw new RangeError("Batch index counts must contain complete non-negative primitives.");
            }
            if (offset === undefined || !Number.isSafeInteger(offset) || offset < 0 || offset % indexSize !== 0) {
                throw new RangeError("Batch index offsets must be non-negative aligned byte offsets.");
            }
            primitiveCount += count / indicesPerPrimitive;
        }
        if (drawCount === 0 || primitiveCount === 0)
            return;
        const pass = this.renderPass, shader = this.shader, vertexArray = this.requireVertexArray();
        if (pass === undefined || shader === undefined) {
            throw new Error("Indexed batch drawing requires an active frame and shader.");
        }
        const indexBuffer = vertexArray.indexBuffer;
        if (indexBuffer === undefined || indexBuffer.format !== "uint32") {
            throw new Error("Indexed batches require a UInt32 index buffer, matching the native batch contract.");
        }
        const availableIndices = indexBuffer.indexCount;
        for (let index = 0; index < drawCount; index += 1) {
            const count = indexCounts[index], offset = indexOffsetsInBytes[index];
            if (count !== 0 && offset / indexSize + count > availableIndices) {
                throw new RangeError("Batch range exceeds the uploaded index buffer.");
            }
        }
        const pipeline = shader.getPipeline(primitiveType, vertexArray);
        pass.setPipeline(pipeline);
        this.currentPipelineBindCount += 1;
        vertexArray.bindBuffers(pass, 1);
        shader.applyBindings(pipeline, pass);
        this.currentIndexedBatchCount += 1;
        for (let index = 0; index < drawCount; index += 1) {
            const count = indexCounts[index];
            if (count === 0)
                continue;
            pass.drawIndexed(count, 1, indexOffsetsInBytes[index] / indexSize, 0, 0);
            this.currentIndexedBatchDrawCallCount += 1;
            this.recordDraw(primitiveType, count / indicesPerPrimitive, 1);
        }
    }
    createShaderResource(vertexSource, fragmentSource) {
        this.throwIfDisposed();
        const shader = new WebGpuShaderResource(this, vertexSource, fragmentSource);
        this.shaders.push(shader);
        return shader;
    }
    createVertexBufferResource(vertexCount, vertexStride) {
        this.throwIfDisposed();
        return new WebGpuVertexBufferResource(this, vertexCount, vertexStride);
    }
    createVertexArrayResource() {
        this.throwIfDisposed();
        return new WebGpuVertexArrayResource(this);
    }
    createTextureResource(width, height, rgbaPixels) {
        this.throwIfDisposed();
        return WebGpuTextureResource.createColor(this, width, height, rgbaPixels);
    }
    createTextureResourceFromPath(_filePath) {
        this.throwIfDisposed();
        throw new Error("Synchronous path-based texture creation is unavailable in a browser.");
    }
    createRenderTargetResource(width, height, surfaceFormat, depthFormat, depthTextureEnabled = false) {
        this.throwIfDisposed();
        return new WebGpuRenderTargetResource(this, width, height, surfaceFormat, depthFormat, depthTextureEnabled);
    }
    clear(options, color, depth = 1, stencil = 0) {
        this.throwIfDisposed();
        this.requireNoActiveQuery();
        const supported = ClearOptions.target | ClearOptions.depthBuffer | ClearOptions.stencil;
        if (!Number.isInteger(options) || (options & ~supported) !== 0) {
            throw new RangeError("options contains unsupported clear flags.");
        }
        if (color === undefined || color === null)
            throw new TypeError("color cannot be null.");
        if (!Number.isFinite(depth) || depth < 0 || depth > 1) {
            throw new RangeError("Clear depth must be finite and between zero and one.");
        }
        if (!Number.isInteger(stencil) || stencil < WEBGPU_RENDER_CONFIG.minimumInt32 ||
            stencil > WEBGPU_RENDER_CONFIG.maximumInt32) {
            throw new RangeError("stencil must be an Int32 value.");
        }
        if (options === ClearOptions.none)
            return;
        if (this.commandEncoder === undefined)
            throw new Error("Clear requires an active WebGPU frame.");
        const clearColor = (options & ClearOptions.target) !== 0;
        const writeMask = clearColor ? this.blendStateValue.colorWriteChannels : ColorWriteChannels.none;
        // Keep the original loadOp fast path. A partial clear must preserve pixels/channels
        // outside the requested region (the native point-shadow atlas overlaps R/G tiles).
        if (this.rasterStateValue.scissorTestEnable || clearColor && writeMask !== ColorWriteChannels.all) {
            const width = this.renderWidth, height = this.renderHeight, r = this.scissorValue;
            const x = this.rasterStateValue.scissorTestEnable ? Math.min(width, r.x) : 0;
            const y = this.rasterStateValue.scissorTestEnable ? Math.min(height, r.y) : 0;
            const right = this.rasterStateValue.scissorTestEnable ? Math.min(width, r.right) : width;
            const bottom = this.rasterStateValue.scissorTestEnable ? Math.min(height, r.bottom) : height;
            const rectangle = new Rectangle(x, y, Math.max(0, right - x), Math.max(0, bottom - y));
            if (rectangle.isEmpty)
                return;
            const count = this.activeColorFormats.length;
            while (this.legacyClearColors.length < count)
                this.legacyClearColors.push(new Vector4(0));
            this.legacyClearColors.length = count;
            for (let i = 0; i < count; i += 1) {
                const c = this.legacyClearColors[i];
                c.x = color.r;
                c.y = color.g;
                c.z = color.b;
                c.w = color.a;
            }
            this.clearRenderer ??= new WebGpuClearRenderer(this);
            this.clearRenderer.clear(this.legacyClearColors, (options & ClearOptions.depthBuffer) !== 0, depth, rectangle, writeMask, (options & ClearOptions.stencil) !== 0, stencil);
            return;
        }
        this.renderPass?.end();
        this.renderPass = undefined;
        this.startRenderPass((options & ClearOptions.target) !== 0 ? "clear" : "load", (options & ClearOptions.depthBuffer) !== 0, depth, (options & ClearOptions.stencil) !== 0, stencil >>> 0, color);
    }
    setRenderTargetResource(resource, width, height) {
        this.requireNoActiveQuery();
        if (resource !== undefined && !(resource instanceof WebGpuRenderTargetResource)) {
            throw new Error("WebGPU requires a WebGPU render target resource.");
        }
        if (resource !== undefined) {
            resource.throwIfDisposed();
            if (resource.device !== this)
                throw new Error("The render target does not belong to this WebGPU graphics device.");
            if (width !== resource.width || height !== resource.height)
                throw new Error("Render target dimensions do not match its backend resource.");
        }
        this.renderPass?.end();
        this.renderPass = undefined;
        this.activeRenderTarget = resource;
        this.activeCube = undefined;
        this.activeCubeColorView = undefined;
        this.activeCubeDepthView = undefined;
        this.activeTargets.length = 0;
        if (resource !== undefined)
            this.activeTargets.push(resource);
        this.colorFormats[0] = resource?.colorFormat ?? this.presentationFormat;
        this.colorFormats.length = 1;
        this.unbindActiveAttachmentTextures();
        this.viewportValue = resource !== undefined ?
            new Viewport(0, 0, width, height) : this.backBufferViewportValue.clone();
        if (this.commandEncoder !== undefined)
            this.startRenderPass("load", false);
    }
    setRenderTargetsCore(resources, width, height) {
        this.requireNoActiveQuery();
        if (resources.length > this.device.limits.maxColorAttachments)
            throw new RangeError("MRT count exceeds the enabled device limit.");
        let bytes = 0;
        for (let i = 0; i < resources.length; i += 1) {
            const target = resources[i];
            if (!(target instanceof WebGpuRenderTargetResource) || target.device !== this || target.width !== width || target.height !== height)
                throw new Error("Incompatible MRT resource.");
            target.throwIfDisposed();
            // WebGPU attachment accounting includes a minimum eight-byte slot for RGBA8 targets.
            const f = target.colorFormat;
            bytes += f === "rgba32float" ? 16 : f === "r32float" || f === "rg16float" ? 4 : 8;
        }
        if (bytes > this.device.limits.maxColorAttachmentBytesPerSample)
            throw new RangeError("MRT formats exceed the enabled bytes-per-sample limit.");
        this.renderPass?.end();
        this.renderPass = undefined;
        this.activeCube = undefined;
        this.activeCubeColorView = undefined;
        this.activeCubeDepthView = undefined;
        this.activeTargets.length = 0;
        this.colorFormats.length = 0;
        for (let i = 0; i < resources.length; i += 1) {
            const target = resources[i];
            this.activeTargets.push(target);
            this.colorFormats.push(target.colorFormat);
        }
        this.activeRenderTarget = this.activeTargets[0];
        this.viewportValue = new Viewport(0, 0, width, height);
        this.unbindActiveAttachmentTextures();
        if (this.commandEncoder !== undefined)
            this.startRenderPass("load", false);
    }
    setRenderTargetCubeCore(resource, face, mip, size) {
        this.requireNoActiveQuery();
        if (!(resource instanceof WebGpuRenderTargetCubeResource) || resource.graphicsDevice !== this)
            throw new Error("Incompatible cube render target.");
        const color = resource.colorView(face, mip), depth = resource.depthView(face, mip);
        this.renderPass?.end();
        this.renderPass = undefined;
        this.activeRenderTarget = undefined;
        this.activeTargets.length = 0;
        this.activeCube = resource;
        this.activeCubeColorView = color;
        this.activeCubeDepthView = depth;
        this.activeCubeSize = size;
        this.colorFormats[0] = resource.colorTextureResource.format;
        this.colorFormats.length = 1;
        this.viewportValue = new Viewport(0, 0, size, size);
        this.unbindActiveAttachmentTextures();
        if (this.commandEncoder !== undefined)
            this.startRenderPass("load", false);
    }
    copyDepthCore(source, destination, width, height) {
        if (!(source instanceof WebGpuRenderTargetResource) || !(destination instanceof WebGpuRenderTargetResource) || source.device !== this || destination.device !== this)
            throw new Error("Incompatible depth copy resources.");
        source.throwIfDisposed();
        destination.throwIfDisposed();
        if (source.depthGpuFormat !== WEBGPU_RENDER_CONFIG.copyableDepthFormat || destination.depthGpuFormat !== source.depthGpuFormat || source.depthTexture === undefined || destination.depthTexture === undefined)
            throw new Error("Depth copy requires opted-in depth32float targets.");
        const from = source.depthTexture, to = destination.depthTexture;
        this.encodeTextureOperation(encoder => encoder.copyTextureToTexture({ texture: from, aspect: "depth-only" }, { texture: to, aspect: "depth-only" }, { width, height }));
    }
    clearRenderTargetsCore(colors, clearDepth, depth, rectangle) {
        this.requireNoActiveQuery();
        if (this.commandEncoder === undefined)
            throw new Error("Clear requires an active WebGPU frame.");
        if (rectangle !== undefined) {
            this.clearRenderer ??= new WebGpuClearRenderer(this);
            this.clearRenderer.clear(colors, clearDepth, depth, rectangle);
            return;
        }
        this.renderPass?.end();
        this.renderPass = undefined;
        this.startRenderPass("clear", clearDepth, depth, false, 0, this.clearColorValue, colors);
    }
    isActiveAttachment(texture) {
        if (this.activeCube?.colorTextureResource.texture === texture)
            return true;
        for (let i = 0; i < this.activeTargets.length; i += 1) {
            const target = this.activeTargets[i];
            if (target.colorTexture === texture || target.depthTexture === texture)
                return true;
        }
        return false;
    }
    validateSampledTexture(texture) {
        if (this.isActiveAttachment(texture.texture))
            throw new Error("An active render attachment cannot be sampled. Bind a different target first.");
    }
    unbindActiveAttachmentTextures() {
        for (let i = 0; i < this.textureBindings.length; i += 1) {
            const texture = this.textureBindings[i];
            if (texture !== undefined && this.isActiveAttachment(texture.texture))
                this.unbindTexture(i);
        }
    }
    /** @internal */
    bindTexture(slot, texture) {
        this.throwIfDisposed();
        if (!Number.isInteger(slot) || slot < 0 || slot >= this.graphicsCapabilities.maximumCombinedTextureSlots)
            throw new RangeError("Texture slot is invalid.");
        this.validateSampledTexture(texture);
        if (this.textureBindings[slot] !== texture) {
            this.textureBindings[slot] = texture;
            this.currentTextureBindCount += 1;
        }
    }
    unbindTexture(slot) {
        if (this.textureBindings[slot] !== undefined) {
            this.textureBindings[slot] = undefined;
            this.currentTextureBindCount += 1;
        }
    }
    setLineWidth(width) {
        this.throwIfDisposed();
        if (!Number.isFinite(width) || width <= 0)
            throw new RangeError("Line width must be finite and positive.");
        if (width !== 1)
            throw new Error("WebGPU line width is fixed to one pixel.");
    }
    /** @internal */
    unbindTextureResource(slot, texture) {
        if (this.textureBindings[slot] === texture) {
            this.textureBindings[slot] = undefined;
            this.currentTextureBindCount += 1;
        }
    }
    /** @internal */
    unbindTextureResourceEverywhere(texture) {
        for (let slot = 0; slot < this.textureBindings.length; slot += 1) {
            if (this.textureBindings[slot] === texture) {
                this.textureBindings[slot] = undefined;
                this.currentTextureBindCount += 1;
            }
        }
    }
    /** @internal */
    releaseTextureBindings(texture) {
        this.unbindTextureResourceEverywhere(texture);
        for (let index = 0; index < this.shaders.length; index += 1) {
            this.shaders[index]?.releaseTextureBindings(texture);
        }
    }
    /** @internal */
    getBoundTexture(slot) { return this.textureBindings[slot]; }
    /** @internal */
    getBoundTextureOrFallback(slot) {
        return this.textureBindings[slot] ?? this.fallbackTexture;
    }
    get supportsInstancedDrawing() { return true; }
    createIndexBufferResource() {
        this.throwIfDisposed();
        return new WebGpuIndexBufferResource(this);
    }
    createInstanceBufferResource(instanceCapacity, instanceStride) {
        this.throwIfDisposed();
        return new WebGpuInstanceBufferResource(this, instanceCapacity, instanceStride);
    }
    /** @internal */
    bindShader(shader) {
        this.throwIfDisposed();
        this.shader = shader;
    }
    /** @internal */
    unregisterShader(shader) {
        if (this.shader === shader)
            this.shader = undefined;
        for (let index = 0; index < this.shaders.length; index += 1) {
            if (this.shaders[index] === shader) {
                this.shaders.splice(index, 1);
                return;
            }
        }
    }
    /** @internal */
    bindVertexArray(vertexArray) {
        this.throwIfDisposed();
        if (this.vertexArray !== vertexArray) {
            this.vertexArray = vertexArray;
            this.currentVertexArrayBindCount += 1;
        }
    }
    /** @internal */
    unbindVertexArray(vertexArray) {
        if (this.vertexArray === vertexArray) {
            this.vertexArray = undefined;
        }
    }
    /** @internal */
    bindVertexBuffer(vertexBuffer) {
        this.throwIfDisposed();
        this.vertexBuffer = vertexBuffer;
    }
    /** @internal */
    unbindVertexBuffer(vertexBuffer) {
        if (this.vertexBuffer === vertexBuffer) {
            this.vertexBuffer = undefined;
        }
    }
    /** @internal */
    bindIndexBuffer(indexBuffer) {
        this.throwIfDisposed();
        this.indexBuffer = indexBuffer;
        this.vertexArray?.setIndexBuffer(indexBuffer);
    }
    /** @internal */
    unbindIndexBuffer(indexBuffer) {
        if (this.indexBuffer === indexBuffer)
            this.indexBuffer = undefined;
    }
    /** @internal */
    bindInstanceBuffer(instanceBuffer) {
        this.throwIfDisposed();
        this.instanceBuffer = instanceBuffer;
    }
    /** @internal */
    unbindInstanceBuffer(instanceBuffer) {
        if (this.instanceBuffer === instanceBuffer)
            this.instanceBuffer = undefined;
    }
    /** @internal */
    getTopology(primitiveType) {
        switch (primitiveType) {
            case PrimitiveType.TriangleList: return "triangle-list";
            case PrimitiveType.LineList: return "line-list";
            default: throw new RangeError("Unsupported primitive type.");
        }
    }
    disposeCore() {
        this.clearRenderer?.dispose();
        this.clearRenderer = undefined;
        this.mipmapGenerator?.dispose();
        this.mipmapGenerator = undefined;
        this.samplerCache.clear();
        this.samplerStateValues.length = 0;
        this.submissionTrackingDisposed = true;
        this.pendingFrameCount = 0;
        this.frameCompletionError = undefined;
        this.renderPass = undefined;
        this.commandEncoder = undefined;
        this.releaseRetiredInstanceSnapshots();
        this.shader = undefined;
        this.vertexArray = undefined;
        this.vertexBuffer = undefined;
        this.indexBuffer = undefined;
        this.instanceBuffer = undefined;
        this.textureBindings.length = 0;
        this.activeRenderTarget = undefined;
        this.pendingQueries.length = 0;
        this.activeQuery = undefined;
        this.activeTargets.length = 0;
        this.backBufferDepthTexture?.destroy();
        this.backBufferDepthTexture = undefined;
        this.defaultAttributeBuffer.destroy();
        this.fallbackTexture.dispose();
        this.gpuFrameTimer.dispose();
        this.shaders.length = 0;
        this.webGpu.dispose();
    }
    getVerticesPerPrimitive(primitiveType) {
        switch (primitiveType) {
            case PrimitiveType.TriangleList:
                return WEBGPU_RENDER_CONFIG.triangleVertexCount;
            case PrimitiveType.LineList:
                return WEBGPU_RENDER_CONFIG.lineVertexCount;
            default:
                throw new RangeError("Unsupported primitive type.");
        }
    }
    drawIndexed(primitiveType, baseVertex, startIndex, primitiveCount, instanceCount) {
        this.throwIfDisposed();
        const pass = this.renderPass, shader = this.shader, vertexArray = this.requireVertexArray();
        if (pass === undefined || shader === undefined)
            throw new Error("Indexed drawing requires an active frame and shader.");
        const indexBuffer = vertexArray.indexBuffer;
        if (indexBuffer === undefined)
            throw new Error("Indexed drawing requires an index buffer.");
        const pipeline = shader.getPipeline(primitiveType, vertexArray);
        pass.setPipeline(pipeline);
        this.currentPipelineBindCount += 1;
        vertexArray.bindBuffers(pass, instanceCount);
        shader.applyBindings(pipeline, pass);
        pass.drawIndexed(this.getVerticesPerPrimitive(primitiveType) * primitiveCount, instanceCount, startIndex, baseVertex, 0);
        this.recordDraw(primitiveType, primitiveCount, instanceCount);
    }
    requireVertexArray() {
        if (this.vertexArray === undefined)
            throw new Error("Drawing requires an active vertex array.");
        return this.vertexArray;
    }
    startRenderPass(colorLoadOp, clearDepth, depthClearValue = 1, clearStencil = false, stencilClearValue = 0, clearColor = this.clearColorValue, colors) {
        const encoder = this.commandEncoder;
        if (encoder === undefined)
            throw new Error("No WebGPU command encoder is active.");
        const colorViews = this.getColorAttachmentViews();
        const attachments = [];
        for (let i = 0; i < colorViews.length; i += 1) {
            const color = colors?.[i];
            attachments.push({ view: colorViews[i], clearValue: color === undefined ? { r: clearColor.r, g: clearColor.g, b: clearColor.b, a: clearColor.a } :
                    { r: color.x, g: color.y, b: color.z, a: color.w }, loadOp: colorLoadOp, storeOp: "store" });
        }
        const depthView = this.activeDepthView;
        const descriptor = { label: "GLooper render pass",
            colorAttachments: attachments };
        if (this.activeQuery !== undefined)
            descriptor.occlusionQuerySet = this.activeQuery.querySet;
        if (depthView !== undefined) {
            descriptor.depthStencilAttachment = { view: depthView,
                depthClearValue, depthLoadOp: clearDepth ? "clear" : "load", depthStoreOp: "store" };
            if (this.activeDepthFormat === WEBGPU_RENDER_CONFIG.depthStencilFormat) {
                descriptor.depthStencilAttachment.stencilClearValue = stencilClearValue;
                descriptor.depthStencilAttachment.stencilLoadOp = clearStencil ? "clear" : "load";
                descriptor.depthStencilAttachment.stencilStoreOp = "store";
            }
        }
        const timestampWrites = this.gpuFrameTimer.createPassTimestampWrites();
        if (timestampWrites !== undefined)
            descriptor.timestampWrites = timestampWrites;
        this.renderPass = encoder.beginRenderPass(descriptor);
        this.applyViewport(this.renderPass);
        this.applyScissor(this.renderPass);
    }
    applyScissor(pass) {
        const width = this.renderWidth;
        const height = this.renderHeight;
        if (!this.rasterStateValue.scissorTestEnable) {
            pass.setScissorRect(0, 0, width, height);
            return;
        }
        // Framework rectangles are top-left; WebGPU scissors have the same origin.
        const r = this.scissorValue;
        const x = Math.min(width, r.x), y = Math.min(height, r.y);
        pass.setScissorRect(x, y, Math.max(0, Math.min(width, r.right) - x), Math.max(0, Math.min(height, r.bottom) - y));
    }
    applyViewport(pass) {
        const targetWidth = this.renderWidth;
        const targetHeight = this.renderHeight;
        const viewport = this.viewportValue;
        const width = Math.max(1, viewport.width), height = Math.max(1, viewport.height);
        const webGpuY = targetHeight - viewport.y - height;
        if (viewport.x < 0 || webGpuY < 0 || viewport.x + width > targetWidth ||
            webGpuY + height > targetHeight) {
            throw new RangeError("Viewport must remain inside the active WebGPU attachment.");
        }
        pass.setViewport(viewport.x, webGpuY, width, height, 0, 1);
    }
    /** Copies active-frame counters without allocating a snapshot or querying the GPU. */
    tryCopyCurrentStatistics(destination) {
        if (destination === undefined || destination === null)
            throw new TypeError("destination cannot be null.");
        if (this.commandEncoder === undefined)
            return false;
        destination.frameNumber = this.frameNumber;
        destination.submittedDrawCallCount = this.currentDrawCount;
        destination.submittedTriangleCount = this.currentTriangleCount;
        destination.submittedLineCount = this.currentLineCount;
        destination.pipelineBindCount = this.currentPipelineBindCount;
        destination.textureBindCount = this.currentTextureBindCount;
        destination.vertexArrayBindCount = this.currentVertexArrayBindCount;
        destination.uniformUploadCount = this.currentUniformUploadCount;
        destination.instanceBufferUploadCount = this.currentInstanceBufferUploadCount;
        destination.instanceBufferUploadByteCount = this.currentInstanceBufferUploadByteCount;
        destination.bindGroupBindCount = this.currentBindGroupBindCount;
        destination.indexedBatchCount = this.currentIndexedBatchCount;
        destination.indexedBatchDrawCallCount = this.currentIndexedBatchDrawCallCount;
        return true;
    }
    tryGetCurrentFrameStatistics() {
        if (this.commandEncoder === undefined)
            return undefined;
        return new GraphicsFrameStatistics(this.frameNumber, this.currentDrawCount, this.currentTriangleCount, this.currentLineCount);
    }
    tryGetLastCompletedFrameStatistics() {
        return this.lastFrameStatistics;
    }
    getDiagnostics() {
        const info = this.webGpu.adapter.info;
        let pipelineCount = 0;
        for (let index = 0; index < this.shaders.length; index += 1) {
            const shader = this.shaders[index];
            if (shader !== undefined)
                pipelineCount += shader.pipelineCount;
        }
        return new WebGpuDeviceDiagnostics(this.webGpu.capabilities, info.vendor, info.architecture, info.device, info.description, this.frameNumber, this.lastCpuFrameDurationMilliseconds, pipelineCount);
    }
    tryGetCurrentWebGpuDriverStateStatistics() {
        if (this.commandEncoder === undefined)
            return undefined;
        return WebGpuDriverStateStatistics.create(this.frameNumber, this.currentPipelineBindCount, this.currentTextureBindCount, this.currentVertexArrayBindCount, this.currentUniformUploadCount, this.currentInstanceBufferUploadCount, this.currentInstanceBufferUploadByteCount, this.currentBindGroupBindCount, this.currentIndexedBatchCount, this.currentIndexedBatchDrawCallCount);
    }
    /** @internal */
    recordUniformUpload() { this.currentUniformUploadCount += 1; }
    /** @internal */
    recordInstanceBufferUpload(byteCount) {
        this.currentInstanceBufferUploadCount += 1;
        this.currentInstanceBufferUploadByteCount += byteCount;
    }
    /** @internal */
    recordBindGroupBind() { this.currentBindGroupBindCount += 1; }
    get isGpuFrameTimingSupported() {
        return this.gpuFrameTimer.isGpuFrameTimingSupported;
    }
    get gpuFrameTimingEnabled() { return this.gpuFrameTimer.gpuFrameTimingEnabled; }
    set gpuFrameTimingEnabled(value) { this.gpuFrameTimer.gpuFrameTimingEnabled = value; }
    get skippedGpuFrameTimingSampleCount() {
        return this.gpuFrameTimer.skippedGpuFrameTimingSampleCount;
    }
    tryDequeueGpuFrameTime() {
        return this.gpuFrameTimer.tryDequeueGpuFrameTime();
    }
    recordDraw(primitiveType, primitiveCount, instanceCount) {
        this.currentDrawCount += 1;
        const submitted = primitiveCount * instanceCount;
        if (primitiveType === PrimitiveType.TriangleList)
            this.currentTriangleCount += submitted;
        else if (primitiveType === PrimitiveType.LineList)
            this.currentLineCount += submitted;
    }
    validateIndexedDrawArguments(primitiveType, baseVertex, minVertexIndex, numVertices, startIndex, primitiveCount) {
        this.throwIfDisposed();
        this.validateInt32(baseVertex, "baseVertex");
        this.validateNonNegativeInt32(minVertexIndex, "minVertexIndex");
        this.validateNonNegativeInt32(numVertices, "numVertices");
        this.validateNonNegativeInt32(startIndex, "startIndex");
        this.validatePrimitiveCount(primitiveType, primitiveCount);
    }
    validatePrimitiveCount(primitiveType, primitiveCount) {
        this.validateNonNegativeInt32(primitiveCount, "primitiveCount");
        const verticesPerPrimitive = this.getVerticesPerPrimitive(primitiveType);
        if (primitiveCount > Math.floor(WEBGPU_RENDER_CONFIG.maximumInt32 / verticesPerPrimitive)) {
            throw new RangeError("primitiveCount exceeds the Int32 element-count range.");
        }
    }
    validateNonNegativeInt32(value, name) {
        if (!Number.isInteger(value) || value < 0 || value > WEBGPU_RENDER_CONFIG.maximumInt32) {
            throw new RangeError(`${name} must be a non-negative Int32 value.`);
        }
    }
    validateInt32(value, name) {
        if (!Number.isInteger(value) || value < WEBGPU_RENDER_CONFIG.minimumInt32 ||
            value > WEBGPU_RENDER_CONFIG.maximumInt32) {
            throw new RangeError(`${name} must be an Int32 value.`);
        }
    }
}
