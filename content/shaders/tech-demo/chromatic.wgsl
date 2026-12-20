// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Texel vector2 1 fragment
// @parameter Parameters vector4 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let delta=input.uv-0.5;let radius=length(delta)/glooper.Parameters.w;
  let shift=delta*glooper.Texel*glooper.Parameters.x*glooper.Parameters.z*smoothstep(glooper.Parameters.y,1.0,radius);
  return vec4<f32>(textureSampleLevel(Source,SourceSampler,input.uv+shift,0.0).r,
    textureSampleLevel(Source,SourceSampler,input.uv,0.0).g,textureSampleLevel(Source,SourceSampler,input.uv-shift,0.0).b,1.0);
}
