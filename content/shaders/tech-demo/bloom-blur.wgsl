// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  var sum=vec3<f32>(0.0);var weight=0.0;let radius=i32(glooper.Parameters.z);
  let variance=max(f32(radius*radius)*0.5,0.001);
  for(var i=-radius;i<=radius;i+=1){let w=exp(-f32(i*i)/variance);
    sum+=textureSampleLevel(Source,SourceSampler,input.uv+glooper.Parameters.xy*f32(i),0.0).rgb*w;weight+=w;}
  return vec4<f32>(sum/weight,1.0);
}
