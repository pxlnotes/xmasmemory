// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let d=glooper.Parameters.xy*0.5;
  return vec4<f32>((textureSampleLevel(Source,SourceSampler,input.uv-d,0.0).rgb
    +textureSampleLevel(Source,SourceSampler,input.uv+vec2<f32>(d.x,-d.y),0.0).rgb
    +textureSampleLevel(Source,SourceSampler,input.uv+vec2<f32>(-d.x,d.y),0.0).rgb
    +textureSampleLevel(Source,SourceSampler,input.uv+d,0.0).rgb)*0.25,1.0);
}
