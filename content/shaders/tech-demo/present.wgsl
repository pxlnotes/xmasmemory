// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter MenuPreview int 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  var sampleColor=textureSampleLevel(Source,SourceSampler,input.uv,0).rgb;
  if(glooper.MenuPreview!=0){
    let d=vec2<f32>(0.5)/vec2<f32>(textureDimensions(Source));
    let diagonal=vec2<f32>(d.x,-d.y);
    let corners=textureSampleLevel(Source,SourceSampler,input.uv+d,0).rgb
               +textureSampleLevel(Source,SourceSampler,input.uv-d,0).rgb
               +textureSampleLevel(Source,SourceSampler,input.uv+diagonal,0).rgb
               +textureSampleLevel(Source,SourceSampler,input.uv-diagonal,0).rgb;
    let shade=mix(0.24,0.72,smoothstep(0.08,0.67,input.uv.x));
    sampleColor=(sampleColor*0.88+corners*0.03)*shade;
  }
  let c=max(sampleColor,vec3<f32>(0));
  // Linear post chain; the non-sRGB canvas receives precisely one output encoding.
  return vec4<f32>(select(12.92*c,1.055*pow(c,vec3<f32>(1.0/2.4))-0.055,c>=vec3<f32>(0.0031308)),1);
}
