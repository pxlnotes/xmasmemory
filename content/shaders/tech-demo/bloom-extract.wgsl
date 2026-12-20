// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @parameter SourceStrength vector2 1 fragment
// @resource Source 2d 0 float fragment
// @resource EmissiveBuffer 2d 1 float fragment
// @resource GlowBuffer 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let c=max(textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb,vec3<f32>(0.0));
  let brightness=max(c.r,max(c.g,c.b));let knee=max(glooper.Parameters.x*glooper.Parameters.y,0.0001);
  let soft=clamp(brightness-glooper.Parameters.x+knee,0.0,2.0*knee);
  let contribution=max(brightness-glooper.Parameters.x,soft*soft/(4.0*knee))/max(brightness,0.0001);
  let threshold=c*pow(clamp(contribution,0.0,1.0),glooper.Parameters.z)*glooper.Parameters.w;
  return vec4<f32>(max(threshold,textureSampleLevel(EmissiveBuffer,EmissiveBufferSampler,input.uv,0.0).rgb*glooper.SourceStrength.x)
    +textureSampleLevel(GlowBuffer,GlowBufferSampler,input.uv,0.0).rgb*glooper.SourceStrength.y,1.0);
}
