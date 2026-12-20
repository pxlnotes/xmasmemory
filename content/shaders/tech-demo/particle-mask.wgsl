// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Texel vector2 1 fragment
// @parameter Spread float 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  var value=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rg;
  for(var y=-1;y<=1;y+=1){for(var x=-1;x<=1;x+=1){let sampleValue=textureSampleLevel(Source,SourceSampler,input.uv+vec2<f32>(f32(x),f32(y))*glooper.Texel*glooper.Spread,0.0).rg;
    if(glooper.Spread<1.5){value.x=max(value.r,sampleValue.r);}value.y=max(value.g,sampleValue.g);}}
  return vec4<f32>(value,0,1);
}
