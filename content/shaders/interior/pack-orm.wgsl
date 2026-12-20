// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Factors vector4 1 fragment
// @parameter Packed int 1 fragment
// @resource MetallicMap 2d 0 float fragment
// @resource SmoothnessMap 2d 1 float fragment
// @resource AoMap 2d 2 float fragment
// @glooper-declarations
struct VertexOutput{@builtin(position) position:vec4<f32>,@location(0) uv:vec2<f32>,}
@vertex fn vertexMain(@location(0) position:vec3<f32>,@location(1) uv:vec2<f32>)->VertexOutput{
  var result:VertexOutput;result.position=vec4<f32>(position.xy,0.0,1.0);
  // The target's first row corresponds to source image row zero, not OpenGL's bottom edge.
  result.uv=vec2<f32>(uv.x,1.0-uv.y);return result;
}
@fragment fn fragmentMain(input:VertexOutput)->@location(0) vec4<f32>{
  let metal=textureSample(MetallicMap,MetallicMapSampler,input.uv);
  let surface=textureSample(SmoothnessMap,SmoothnessMapSampler,input.uv).r*glooper.Factors.y;
  let roughness=select(surface,1.0-select(surface,metal.a,glooper.Packed!=0),glooper.Factors.w!=0.0);
  let ao=textureSample(AoMap,AoMapSampler,input.uv).r;
  return vec4<f32>(select(ao,metal.g,glooper.Packed!=0),roughness,metal.r*glooper.Factors.x,1.0);
}
