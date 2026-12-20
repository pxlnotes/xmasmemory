// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter BlurStep vector2 1 fragment
// @parameter FarPlane float 1 fragment
// @parameter BlurRadius int 1 fragment
// @resource Source 2d 0 float fragment
// @resource DepthBuffer 2d 1 float fragment
// @resource NormalBuffer 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) f32{
  let center=textureSampleLevel(DepthBuffer,DepthBufferSampler,input.uv,0).r*glooper.FarPlane;
  let n=normalize(textureSampleLevel(NormalBuffer,NormalBufferSampler,input.uv,0).xyz*2.0-1.0);var sum=0.0;var weight=0.0;
  for(var i= -glooper.BlurRadius;i<=glooper.BlurRadius;i++){
    let uv=input.uv+glooper.BlurStep*f32(i);let d=textureSampleLevel(DepthBuffer,DepthBufferSampler,uv,0).r*glooper.FarPlane;
    let normal=normalize(textureSampleLevel(NormalBuffer,NormalBufferSampler,uv,0).xyz*2.0-1.0);
    let w=exp(-f32(i*i)*0.5-abs(d-center)*4.0)*pow(max(dot(normal,n),0.0),16.0);sum+=textureSampleLevel(Source,SourceSampler,uv,0).r*w;weight+=w;
  }
  return sum/max(weight,0.0001);
}
