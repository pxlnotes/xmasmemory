const source = `
@group(0) @binding(0) var sourceMip: texture_2d<f32>;
@vertex fn vertexMain(@builtin(vertex_index) index:u32)->@builtin(position) vec4<f32>{
  let x=f32((index<<1u)&2u); let y=f32(index&2u);
  return vec4<f32>(x*2.0-1.0,1.0-y*2.0,0.0,1.0);
}
@fragment fn fragmentMain(@builtin(position) pixel:vec4<f32>)->@location(0) vec4<f32>{
  let size=textureDimensions(sourceMip); let outputSize=max(size/2u,vec2<u32>(1u));
  let p=vec2<u32>(pixel.xy); let begin=p*size/outputSize; let end=(p+vec2<u32>(1u))*size/outputSize;
  var sum=vec4<f32>(0.0); var count=0.0;
  for(var y=begin.y;y<end.y;y+=1u){for(var x=begin.x;x<end.x;x+=1u){
    sum+=textureLoad(sourceMip,vec2<i32>(i32(x),i32(y)),0);count+=1.0;
  }}
  return sum/count;
}`;
/** Load-only reduction preserves float formats and averages sRGB in linear space. */
export class WebGpuMipmapGenerator {
    graphics;
    pipelines = new Map();
    layout;
    pipelineLayout;
    module;
    constructor(graphics) {
        this.graphics = graphics;
        this.module = graphics.device.createShaderModule({ label: "GLooper mip reduction", code: source });
        this.layout = graphics.device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2,
                    texture: { sampleType: "unfilterable-float", viewDimension: "2d" } }] });
        this.pipelineLayout = graphics.device.createPipelineLayout({ bindGroupLayouts: [this.layout] });
    }
    generate(texture, format, levels, layers) {
        if (levels < 2)
            return;
        let pipeline = this.pipelines.get(format);
        if (pipeline === undefined) {
            pipeline = this.graphics.device.createRenderPipeline({ label: "GLooper mip reduction", layout: this.pipelineLayout,
                vertex: { module: this.module, entryPoint: "vertexMain" },
                fragment: { module: this.module, entryPoint: "fragmentMain", targets: [{ format }] }, primitive: { topology: "triangle-list" } });
            this.pipelines.set(format, pipeline);
        }
        const selected = pipeline;
        this.graphics.encodeTextureOperation(encoder => {
            for (let layer = 0; layer < layers; layer += 1) {
                for (let level = 1; level < levels; level += 1) {
                    const input = texture.createView({ dimension: "2d", baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: level - 1, mipLevelCount: 1 });
                    const output = texture.createView({ dimension: "2d", baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: level, mipLevelCount: 1 });
                    const bindings = this.graphics.device.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: input }] });
                    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: output, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
                    pass.setPipeline(selected);
                    pass.setBindGroup(0, bindings);
                    pass.draw(3);
                    pass.end();
                }
            }
        });
    }
    dispose() { this.pipelines.clear(); }
}
