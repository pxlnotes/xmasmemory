// GLOOPER_WEBGPU_LAYOUT_V1
// @resource AlbedoBuffer 2d 0 float fragment
// @resource NormalBuffer 2d 1 float fragment
// @resource PositionBuffer 2d 2 float fragment
// @resource EmissiveBuffer 2d 3 float fragment
// @resource DepthBuffer 2d 4 float fragment
// @resource GlowBuffer 2d 5 float fragment
// @resource Occlusion 2d 6 float fragment
// @resource CloudReceiverMap 2d 10 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:light-inputs
// INTERIOR_INCLUDE:lighting-inputs
// INTERIOR_INCLUDE:shadow-sampling
// INTERIOR_INCLUDE:brdf
// INTERIOR_INCLUDE:light-evaluation
// INTERIOR_INCLUDE:environment-lighting
const EXTENDED_RENDERING:bool = true;
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let uv=input.uv;let position=textureSampleLevel(PositionBuffer,PositionBufferSampler,uv,0);
  if(position.a< -1.5||textureSampleLevel(DepthBuffer,DepthBufferSampler,uv,0).r>=1.0){return vec4<f32>(0,0,0,1);}
  let albedo=textureSampleLevel(AlbedoBuffer,AlbedoBufferSampler,uv,0);let normal=textureSampleLevel(NormalBuffer,NormalBufferSampler,uv,0);
  let n=normalize(normal.xyz*2.0-1.0);let v=normalize(glooper.CameraPosition-position.xyz);
  let emission=textureSampleLevel(EmissiveBuffer,EmissiveBufferSampler,uv,0);let glow=textureSampleLevel(GlowBuffer,GlowBufferSampler,uv,0);
  let ao=textureSampleLevel(Occlusion,OcclusionSampler,uv,0).r;var receiver=1.0;
  if(EXTENDED_RENDERING&&glooper.CloudEnabled!=0){receiver=textureSampleLevel(CloudReceiverMap,CloudReceiverMapSampler,uv,0).r;}
  let environment=environmentLighting(position.xyz,n,v,albedo.rgb,albedo.a,normal.a,vec2<f32>(ao*emission.a,glow.a));
  let direct=directLighting(position.xyz,n,v,albedo.rgb,albedo.a,normal.a,position.a<2.5,receiver);
  return vec4<f32>(emission.rgb+environment+direct,1);
}
