import { ColorWriteChannels } from "@glooper/framework";
import { WebGpuUniformBufferResource } from "./webgpu-uniform-buffer-resource.js";
import { WEBGPU_RENDER_CONFIG as CONFIG } from "./webgpu-render-config.js";
/** Explicit clears ignore draw state; legacy clears supply their color mask/scissor without changing application state. */
export class WebGpuClearRenderer {
    graphics;
    layouts;
    pipelineLayout;
    pipelines = new Map();
    buffers = [];
    groups = [];
    values;
    offsets = new Uint32Array(1);
    sliceSize;
    epoch = -1;
    page = 0;
    offset = 0;
    constructor(graphics) {
        this.graphics = graphics;
        this.values = new Float32Array((graphics.device.limits.maxColorAttachments + 1) * 4);
        const alignment = graphics.device.limits.minUniformBufferOffsetAlignment;
        this.sliceSize = Math.ceil(this.values.byteLength / alignment) * alignment;
        this.layouts = graphics.device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2,
                    buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: this.values.byteLength } }] });
        this.pipelineLayout = graphics.device.createPipelineLayout({ bindGroupLayouts: [this.layouts] });
    }
    clear(colors, clearDepth, depth, rectangle, writeMask = ColorWriteChannels.all, clearStencil = false, stencil = 0) {
        const graphics = this.graphics;
        if (rectangle.isEmpty)
            return;
        if (rectangle.right > graphics.renderWidth || rectangle.bottom > graphics.renderHeight)
            throw new RangeError("Clear rectangle exceeds the attachment.");
        clearDepth = clearDepth && graphics.hasActiveDepthAttachment;
        clearStencil = clearStencil && graphics.hasActiveDepthAttachment && graphics.activeDepthFormat === CONFIG.depthStencilFormat;
        if (writeMask === ColorWriteChannels.none && !clearDepth && !clearStencil)
            return;
        if (this.epoch !== graphics.instanceUploadEpoch) {
            this.epoch = graphics.instanceUploadEpoch;
            this.page = 0;
            this.offset = 0;
        }
        if (this.offset + this.sliceSize > CONFIG.uniformArenaPageSize) {
            this.page += 1;
            this.offset = 0;
        }
        if (this.buffers[this.page] === undefined) {
            const buffer = new WebGpuUniformBufferResource(graphics, CONFIG.uniformArenaPageSize, "GLooper clear uniforms");
            this.buffers.push(buffer);
            this.groups.push(graphics.device.createBindGroup({ layout: this.layouts,
                entries: [{ binding: 0, resource: { buffer: buffer.gpuBuffer, offset: 0, size: this.values.byteLength } }] }));
        }
        for (let i = 0; i < colors.length; i += 1) {
            const c = colors[i], o = i * 4;
            this.values[o] = c.x;
            this.values[o + 1] = c.y;
            this.values[o + 2] = c.z;
            this.values[o + 3] = c.w;
        }
        this.values[this.values.length - 4] = depth;
        this.buffers[this.page].setData(this.values, this.offset);
        graphics.recordUniformUpload();
        this.offsets[0] = this.offset;
        this.offset += this.sliceSize;
        const pipeline = this.getPipeline(clearDepth, writeMask, clearStencil), bindings = this.groups[this.page];
        graphics.encodeTextureOperation(encoder => {
            const views = graphics.getColorAttachmentViews(), attachments = [];
            for (let i = 0; i < views.length; i += 1)
                attachments.push({ view: views[i], loadOp: "load", storeOp: "store" });
            const descriptor = { label: "GLooper scissored clear", colorAttachments: attachments };
            if (graphics.activeDepthView !== undefined) {
                const depthAttachment = { view: graphics.activeDepthView, depthLoadOp: "load", depthStoreOp: "store" };
                if (graphics.activeDepthFormat === CONFIG.depthStencilFormat) {
                    depthAttachment.stencilLoadOp = "load";
                    depthAttachment.stencilStoreOp = "store";
                }
                descriptor.depthStencilAttachment = depthAttachment;
            }
            const pass = encoder.beginRenderPass(descriptor);
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, bindings, this.offsets);
            if (clearStencil)
                pass.setStencilReference(stencil & CONFIG.stencilMask);
            pass.setScissorRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
            pass.draw(3);
            pass.end();
        });
    }
    getPipeline(clearDepth, writeMask, clearStencil) {
        const g = this.graphics, formats = g.activeColorFormats, hasDepth = g.hasActiveDepthAttachment;
        const key = formats.join(",") + ":" + hasDepth + ":" + g.activeDepthFormat + ":" + clearDepth + ":" + writeMask + ":" + clearStencil;
        const cached = this.pipelines.get(key);
        if (cached !== undefined)
            return cached;
        let fields = "", assignments = "";
        const targets = [];
        for (let i = 0; i < formats.length; i += 1) {
            const format = formats[i], scalar = format === "r32float", pair = format === "rg32float" || format === "rg16float";
            fields += `@location(${i}) color${i}: ${scalar ? "f32" : pair ? "vec2<f32>" : "vec4<f32>"},`;
            assignments += `out.color${i}=settings.colors[${i}]${scalar ? ".x" : pair ? ".xy" : ""};`;
            targets.push({ format, writeMask });
        }
        if (clearDepth) {
            fields += "@builtin(frag_depth) depth:f32,";
            assignments += "out.depth=settings.depth.x;";
        }
        const code = `struct Settings{colors:array<vec4<f32>,${g.device.limits.maxColorAttachments}>,depth:vec4<f32>,}
      @group(0) @binding(0) var<uniform> settings:Settings;
      struct Output{${fields}}
      @vertex fn vertexMain(@builtin(vertex_index) i:u32)->@builtin(position) vec4<f32>{
        let p=vec2<f32>(f32((i<<1u)&2u),f32(i&2u));return vec4<f32>(p*2.0-vec2<f32>(1.0),0.0,1.0);}
      @fragment fn fragmentMain()->Output{var out:Output;${assignments}return out;}`;
        const module = g.device.createShaderModule({ label: "GLooper clear", code });
        const descriptor = { layout: this.pipelineLayout, vertex: { module, entryPoint: CONFIG.vertexEntryPoint },
            fragment: { module, entryPoint: CONFIG.fragmentEntryPoint, targets }, primitive: { topology: "triangle-list" } };
        if (hasDepth)
            descriptor.depthStencil = { format: g.activeDepthFormat, depthWriteEnabled: clearDepth, depthCompare: "always" };
        if (clearStencil) {
            const state = descriptor.depthStencil;
            state.stencilFront = { compare: "always", failOp: "keep", depthFailOp: "keep", passOp: "replace" };
            state.stencilBack = { compare: "always", failOp: "keep", depthFailOp: "keep", passOp: "replace" };
            state.stencilReadMask = CONFIG.stencilMask;
            state.stencilWriteMask = CONFIG.stencilMask;
        }
        const pipeline = g.device.createRenderPipeline(descriptor);
        this.pipelines.set(key, pipeline);
        return pipeline;
    }
    dispose() { for (let i = 0; i < this.buffers.length; i += 1)
        this.buffers[i].dispose(); this.buffers.length = 0; this.groups.length = 0; this.pipelines.clear(); }
}
