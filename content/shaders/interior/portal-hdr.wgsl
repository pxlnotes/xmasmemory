// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter PortalBlockIds vector2 1 fragment
// @resource SourceHdr 2d 0 float fragment
// @resource NeighbourHdr 2d 1 float fragment
// @resource A2 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:portal-selection
struct PortalHdrOutput{@location(0) color:vec4<f32>,@location(1) block:f32,}
@fragment fn fragmentMain(input:FullscreenOutput)->PortalHdrOutput{
  let other=portalSelect(input.uv,textureSampleLevel(A2,A2Sampler,input.uv,0.0));var result:PortalHdrOutput;
  if(other){result.color=textureSampleLevel(NeighbourHdr,NeighbourHdrSampler,input.uv,0.0);result.block=glooper.PortalBlockIds.y;}
  else{result.color=textureSampleLevel(SourceHdr,SourceHdrSampler,input.uv,0.0);result.block=glooper.PortalBlockIds.x;}return result;
}
