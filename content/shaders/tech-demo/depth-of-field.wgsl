// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Texel vector2 1 fragment
// @parameter DofModes vector2 1 fragment
// @parameter Parameters vector4 1 fragment
// @parameter Settings vector4 1 fragment
// @parameter DofSampling vector4 1 fragment
// @parameter FarPlane float 1 fragment
// @parameter CameraPosition vector3 1 fragment
// @resource Source 2d 0 float fragment
// @resource DepthBuffer 2d 1 float fragment
// @resource PositionBuffer 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
fn sceneDistance(uv:vec2<f32>)->f32{
  if(glooper.DofModes.x<0.5){return textureSampleLevel(DepthBuffer,DepthBufferSampler,uv,0.0).r*glooper.FarPlane;}
  let p=textureSampleLevel(PositionBuffer,PositionBufferSampler,uv,0.0);
  return select(glooper.FarPlane,length(p.xyz-glooper.CameraPosition),p.a> -1.5);
}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let depth=sceneDistance(input.uv);var coc=0.0;
  if(glooper.DofModes.y<0.5){coc=select(smoothstep(glooper.Parameters.w,glooper.Settings.x,depth),
    clamp((glooper.Parameters.x-depth-glooper.Parameters.y)/max(glooper.Parameters.y,glooper.DofSampling.x),0.0,1.0),depth<glooper.Parameters.x);
  }else if(glooper.DofModes.y<1.5){let d=clamp(abs(depth-glooper.Parameters.x)/max(glooper.Parameters.y,glooper.DofSampling.x),0.0,1.0);coc=d*d*(3.0-2.0*d);
  }else{coc=smoothstep(glooper.Parameters.w,glooper.Settings.x,depth);}
  let original=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb;
  if(coc<=glooper.DofSampling.y){return vec4<f32>(original,1.0);}
  var sum=original*glooper.Settings.y;var total=glooper.Settings.y;
  for(var y=-1;y<=1;y+=1){for(var x=-1;x<=1;x+=1){if(x==0&&y==0){continue;}let diagonal=x!=0&&y!=0;
    let uv=input.uv+vec2<f32>(f32(x),f32(y))*glooper.Texel*glooper.Parameters.z*coc*select(glooper.DofSampling.z,glooper.DofSampling.w,diagonal);
    let sampleDepth=sceneDistance(uv);let weight=select(glooper.Settings.z,glooper.Settings.w,diagonal)*select(1.0,0.02,sampleDepth<depth-glooper.Parameters.y);
    sum+=textureSampleLevel(Source,SourceSampler,uv,0.0).rgb*weight;total+=weight;}}
  return vec4<f32>(sum/max(total,0.0001),1.0);
}
