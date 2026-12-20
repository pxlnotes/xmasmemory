// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @parameter Weights vector4 1 fragment
// @parameter WideWeight float 1 fragment
// @resource Source 2d 0 float fragment
// @resource Bloom0 2d 1 float fragment
// @resource Bloom1 2d 2 float fragment
// @resource Bloom2 2d 3 float fragment
// @resource Bloom3 2d 4 float fragment
// @resource Bloom4 2d 5 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let bloom=textureSampleLevel(Bloom0,Bloom0Sampler,input.uv,0.0).rgb*glooper.Weights.x
    +textureSampleLevel(Bloom1,Bloom1Sampler,input.uv,0.0).rgb*glooper.Weights.y
    +textureSampleLevel(Bloom2,Bloom2Sampler,input.uv,0.0).rgb*glooper.Weights.z
    +textureSampleLevel(Bloom3,Bloom3Sampler,input.uv,0.0).rgb*glooper.Weights.w
    +textureSampleLevel(Bloom4,Bloom4Sampler,input.uv,0.0).rgb*glooper.WideWeight;
  return vec4<f32>(textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb+bloom*glooper.Parameters.x,1.0);
}
