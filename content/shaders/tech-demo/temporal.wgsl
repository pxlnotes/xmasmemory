// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter PortalHasBlockMask int 1 fragment
// @parameter ParticleReactiveEnabled int 1 fragment
// @parameter WaterReactiveEnabled int 1 fragment
// @parameter PreviousViewProjection matrix 1 fragment
// @parameter PreviousView matrix 1 fragment
// @parameter HistoryValid int 1 fragment
// @parameter Texel vector2 1 fragment
// @parameter Parameters vector4 1 fragment
// @parameter Settings vector4 1 fragment
// @parameter FarPlane float 1 fragment
// @resource Source 2d 0 float fragment
// @resource History 2d 1 float fragment
// @resource HistoryDepth 2d 2 float fragment
// @resource PositionBuffer 2d 3 float fragment
// @resource DepthBuffer 2d 4 float fragment
// @resource PortalBlockMask 2d 5 float fragment
// @resource PortalHistoryBlock 2d 6 float fragment
// @resource ParticleReactive 2d 7 float fragment
// @resource PreviousParticleReactive 2d 8 float fragment
// @resource WaterReactive 2d 9 float fragment
// @resource PreviousWaterReactive 2d 10 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let current=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb;let unchanged=vec4<f32>(current,1.0);
  let world=textureSampleLevel(PositionBuffer,PositionBufferSampler,input.uv,0.0);
  if(glooper.HistoryValid==0||world.a< -1.5||textureSampleLevel(DepthBuffer,DepthBufferSampler,input.uv,0.0).r>=1.0){return unchanged;}
  let previous=glooper.PreviousViewProjection*vec4<f32>(world.xyz,1.0);if(previous.w<=0.0){return unchanged;}
  let ndc=previous.xy/previous.w;let uv=vec2<f32>(ndc.x*0.5+0.5,0.5-ndc.y*0.5);
  if(any(uv<vec2<f32>(0.0))||any(uv>vec2<f32>(1.0))){return unchanged;}
  if(glooper.PortalHasBlockMask!=0&&abs(textureSampleLevel(PortalBlockMask,PortalBlockMaskSampler,input.uv,0.0).r
    -textureSampleLevel(PortalHistoryBlock,PortalHistoryBlockSampler,uv,0.0).r)>0.25){return unchanged;}
  let expected=-(glooper.PreviousView*vec4<f32>(world.xyz,1.0)).z/glooper.FarPlane;
  let actual=textureSampleLevel(HistoryDepth,HistoryDepthSampler,uv,0.0).r;
  if(abs(expected-actual)>glooper.Settings.w*max(expected,0.02)){return unchanged;}
  var lo=current;var hi=current;
  for(var y=-1;y<=1;y+=1){for(var x=-1;x<=1;x+=1){let c=textureSampleLevel(Source,SourceSampler,input.uv+vec2<f32>(f32(x),f32(y))*glooper.Texel,0.0).rgb;lo=min(lo,c);hi=max(hi,c);}}
  let history=clamp(textureSampleLevel(History,HistorySampler,uv,0.0).rgb,lo*glooper.Parameters.y-glooper.Parameters.w,hi*glooper.Parameters.z+glooper.Parameters.w);
  let change=abs(dot(current-history,vec3<f32>(0.2126,0.7152,0.0722)))/max(dot(current,vec3<f32>(0.2126,0.7152,0.0722)),0.1);
  let reactive=clamp(change*glooper.Settings.x,0.0,1.0);let motion=clamp(length(input.uv-uv)*glooper.Settings.y,0.0,1.0);
  var weight=min(glooper.Parameters.x,glooper.Settings.z)*(1.0-reactive)*(1.0-motion);var coverage=0.0;
  if(glooper.ParticleReactiveEnabled!=0){let p=max(textureSampleLevel(ParticleReactive,ParticleReactiveSampler,input.uv,0.0).rg,
    max(textureSampleLevel(PreviousParticleReactive,PreviousParticleReactiveSampler,uv,0.0).rg,textureSampleLevel(PreviousParticleReactive,PreviousParticleReactiveSampler,input.uv,0.0).rg));coverage=max(p.r,p.g)*8.0;}
  if(glooper.WaterReactiveEnabled!=0){coverage=max(coverage,max(textureSampleLevel(WaterReactive,WaterReactiveSampler,input.uv,0.0).r,
    max(textureSampleLevel(PreviousWaterReactive,PreviousWaterReactiveSampler,uv,0.0).r,textureSampleLevel(PreviousWaterReactive,PreviousWaterReactiveSampler,input.uv,0.0).r))*0.85);}
  weight*=1.0-clamp(coverage,0.0,1.0);return vec4<f32>(mix(current,history,weight),1.0);
}
