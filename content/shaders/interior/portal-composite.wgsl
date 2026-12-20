// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter View matrix 1 fragment
// @parameter Projection matrix 1 fragment
// @resource A0 2d 0 float fragment
// @resource A1 2d 1 float fragment
// @resource A2 2d 2 float fragment
// @resource A3 2d 3 float fragment
// @resource A4 2d 4 float fragment
// @resource A5 2d 5 float fragment
// @resource B0 2d 6 float fragment
// @resource B1 2d 7 float fragment
// @resource B2 2d 8 float fragment
// @resource B3 2d 9 float fragment
// @resource B4 2d 10 float fragment
// @resource B5 2d 11 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:portal-selection
struct PortalOutput{@location(0) albedo:vec4<f32>,@location(1) normal:vec4<f32>,@location(2) position:vec4<f32>,@location(3) emissive:vec4<f32>,@location(4) depth:f32,@location(5) glow:vec4<f32>,@builtin(frag_depth) hardwareDepth:f32,}
@fragment fn fragmentMain(input:FullscreenOutput)->PortalOutput{
  let uv=input.uv;let a=textureSampleLevel(A2,A2Sampler,uv,0.0);let remote=portalSelect(uv,a);var result:PortalOutput;
  if(remote){result.albedo=textureSampleLevel(B0,B0Sampler,uv,0.0);result.normal=textureSampleLevel(B1,B1Sampler,uv,0.0);
    result.position=textureSampleLevel(B2,B2Sampler,uv,0.0);if(result.position.w>=0.0){result.position=vec4<f32>(result.position.xyz-glooper.PortalOffset,result.position.w);}
    result.emissive=textureSampleLevel(B3,B3Sampler,uv,0.0);result.depth=textureSampleLevel(B4,B4Sampler,uv,0.0).r;result.glow=textureSampleLevel(B5,B5Sampler,uv,0.0);
  }else{result.albedo=textureSampleLevel(A0,A0Sampler,uv,0.0);result.normal=textureSampleLevel(A1,A1Sampler,uv,0.0);result.position=a;
    result.emissive=textureSampleLevel(A3,A3Sampler,uv,0.0);result.depth=textureSampleLevel(A4,A4Sampler,uv,0.0).r;result.glow=textureSampleLevel(A5,A5Sampler,uv,0.0);}
  result.hardwareDepth=1.0;if(result.position.w>=0.0){let clip=glooper.Projection*glooper.View*vec4<f32>(result.position.xyz,1.0);result.hardwareDepth=clamp(clip.z/clip.w*0.5+0.5,0.0,1.0);}
  return result;
}
