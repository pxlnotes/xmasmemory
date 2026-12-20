// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter BandFirst int 1 fragment
// @resource PreviousBand 2d 8 float fragment
// @resource OpaqueDepth 2d 9 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:water-layers
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let layers=waterLayers(input.uv);let previous=textureSampleLevel(PreviousBand,PreviousBandSampler,input.uv,0.0);let upper=select(previous.g,2.0,glooper.BandFirst!=0);
  let opaque=textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,input.uv,0.0).r;var depth=0.0;var tag=0.0;
  for(var i=0;i<glooper.LayerCount;i+=1){if(layers[i].y>0.001&&layers[i].x<upper-0.000001&&layers[i].x<=opaque+0.000001&&layers[i].x>depth){depth=layers[i].x;tag=f32(i+1)+layers[i].y*0.5;}}
  return vec4<f32>(opaque,depth,upper,tag);
}
