// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter PreviousViewProjection matrix 1 fragment
// @parameter Texel vector2 1 fragment
// @parameter Parameters vector4 1 fragment
// @parameter ExtraControls vector4 1 fragment
// @parameter PortalHasBlockMask int 1 fragment
// @resource Source 2d 0 float fragment
// @resource PositionBuffer 2d 1 float fragment
// @resource DepthBuffer 2d 2 float fragment
// @resource PortalBlockMask 2d 3 float fragment
// @resource PortalHistoryBlock 2d 4 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let p=textureSampleLevel(PositionBuffer,PositionBufferSampler,input.uv,0.0);let current=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb;
  if(p.a< -1.5){return vec4<f32>(current,1.0);}let previous=glooper.PreviousViewProjection*vec4<f32>(p.xyz,1.0);
  if(previous.w<=0.0){return vec4<f32>(current,1.0);}let ndc=previous.xy/previous.w;let historyUv=vec2<f32>(ndc.x*0.5+0.5,0.5-ndc.y*0.5);
  var block=0.0;if(glooper.PortalHasBlockMask!=0){block=textureSampleLevel(PortalBlockMask,PortalBlockMaskSampler,input.uv,0.0).r;
    if(any(historyUv<vec2<f32>(0.0))||any(historyUv>vec2<f32>(1.0))||abs(textureSampleLevel(PortalHistoryBlock,PortalHistoryBlockSampler,historyUv,0.0).r-block)>0.5){return vec4<f32>(current,1.0);}}
  var motion=input.uv-historyUv;let radius=clamp(length(input.uv-0.5)/glooper.ExtraControls.w,0.0,1.0);
  motion*=glooper.ExtraControls.x*mix(glooper.ExtraControls.y,glooper.ExtraControls.z,radius);
  let pixels=motion/glooper.Texel;motion*=min(1.0,glooper.Parameters.x/max(length(pixels),0.001));let depth=textureSampleLevel(DepthBuffer,DepthBufferSampler,input.uv,0.0).r;
  var sum=current;var total=1.0;for(var i=1;i<8;i+=1){let uv=clamp(input.uv-motion*(f32(i)/7.0),vec2<f32>(0.0),vec2<f32>(1.0));
    var weight=select(0.0,1.0,abs(textureSampleLevel(DepthBuffer,DepthBufferSampler,uv,0.0).r-depth)<0.01);
    if(glooper.PortalHasBlockMask!=0&&abs(textureSampleLevel(PortalBlockMask,PortalBlockMaskSampler,uv,0.0).r-block)>0.5){weight=0.0;}
    sum+=textureSampleLevel(Source,SourceSampler,uv,0.0).rgb*weight;total+=weight;}
  return vec4<f32>(sum/total,1.0);
}
