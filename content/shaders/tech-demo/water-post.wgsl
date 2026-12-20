// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter PostMode int 1 fragment
// @parameter FarPlane float 1 fragment
// @parameter InverseView matrix 1 fragment
// @parameter InverseProjection matrix 1 fragment
// @resource OpaqueDepth 2d 8 float fragment
// @resource OpaquePosition 2d 9 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:water-layers
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let layers=waterLayers(input.uv);let original=textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,input.uv,0.0).r;var depth=original;var coverage=0.0;
  for(var i=0;i<glooper.LayerCount;i+=1){if(layers[i].y>0.001&&layers[i].x<depth){depth=layers[i].x;coverage=layers[i].y;}}
  if(glooper.PostMode==0){return vec4<f32>(mix(original,depth,coverage),0,0,1);}if(glooper.PostMode==2){return vec4<f32>(coverage,0,0,1);}
  let ray=glooper.InverseProjection*vec4<f32>(input.uv.x*2.0-1.0,1.0-input.uv.y*2.0,1,1);let p=ray.xyz/max(abs(ray.z),0.00001)*depth*glooper.FarPlane;
  let world=(glooper.InverseView*vec4<f32>(p,1)).xyz;let opaque=textureSampleLevel(OpaquePosition,OpaquePositionSampler,input.uv,0.0);
  return vec4<f32>(mix(opaque.xyz,world,coverage),mix(opaque.w,1.0,coverage));
}
