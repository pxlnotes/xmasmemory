fn cloudTexel(uv:vec2<f32>)->f32{
  let size=vec2<f32>(textureDimensions(SunMap));let p=(glooper.CloudRect.xy+fract(uv)*glooper.CloudRect.zw)*size-0.5;
  let cell=vec2<i32>(floor(p));let f=fract(p);
  return mix(mix(textureLoad(SunMap,cell,0).r,textureLoad(SunMap,cell+vec2<i32>(1,0),0).r,f.x),
    mix(textureLoad(SunMap,cell+vec2<i32>(0,1),0).r,textureLoad(SunMap,cell+vec2<i32>(1),0).r,f.x),f.y);
}
fn cloudDensity(worldXZ:vec2<f32>)->f32{
  let uv=worldXZ*glooper.CloudTransform.xy+glooper.CloudTransform.zw;
  let value=clamp((mix(cloudTexel(uv),cloudTexel(uv*3.0),glooper.CloudLayer.y)-0.5)*glooper.CloudControls.w+0.5,0.0,1.0);
  return pow(smoothstep(1.0-glooper.CloudControls.y-glooper.CloudControls.z,1.0-glooper.CloudControls.y+glooper.CloudControls.z,value),glooper.CloudLayer.w);
}
fn cloudVisibility(position:vec3<f32>,receiver:f32)->f32{
  if(!EXTENDED_RENDERING||glooper.CloudEnabled==0||receiver<=0.0||glooper.CloudSun.y>=-0.0001){return 1.0;}
  let t=(glooper.CloudLayer.x-position.y)/(-glooper.CloudSun.y);if(t<=0.0){return 1.0;}
  return 1.0-cloudDensity((position-glooper.CloudSun*t).xz)*glooper.CloudControls.x*receiver;
}
fn sampleSunTile(cascade:i32,position:vec3<f32>,normal:vec3<f32>,light:vec3<f32>)->f32{
  var matrix=glooper.SunMatrix;if(cascade>0){matrix=glooper.CascadeMatrices[cascade-1];}
  var biasScale=1.0;if(EXTENDED_RENDERING&&glooper.CascadeMode!=0){biasScale=glooper.CascadeBiasScale[cascade];}
  let clip=matrix*vec4<f32>(position+normal*glooper.SunFilter.x*biasScale,1);
  let local=clip.xyz/clip.w*0.5+0.5;if(any(local<vec3<f32>(0))||any(local>vec3<f32>(1))){return 1.0;}
  let rect=glooper.CascadeRects[cascade];let texel=1.0/vec2<f32>(textureDimensions(SunMap));
  let uv=rect.xy+vec2<f32>(local.x,1.0-local.y)*rect.zw;let low=rect.xy+texel*0.5;let high=rect.xy+rect.zw-texel*0.5;
  let compare=local.z-(glooper.BiasSettings.x+glooper.BiasSettings.y*(1.0-max(dot(normal,light),0.0)))*biasScale;
  if(glooper.VsmEnabled!=0){
    let moments=textureSampleLevel(SunMap,SunMapSampler,clamp(uv,low,high),0).rg;
    let variance=max(moments.y-moments.x*moments.x,glooper.VsmSettings.x);let delta=compare-moments.x;
    let probability=clamp((variance/(variance+delta*delta)-glooper.VsmSettings.y)/(1.0-glooper.VsmSettings.y),0.0,1.0);
    return select(mix(glooper.VsmSettings.z,1.0,probability),1.0,compare<=moments.x);
  }
  var filterScale=1.0;if(EXTENDED_RENDERING&&glooper.CascadeMode!=0){filterScale=glooper.CascadeFilterScale[cascade];}
  let stepSize=texel*glooper.SunFilter.y*glooper.SunFilter.z*filterScale;var sum=0.0;
  for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){sum+=step(compare,textureSampleLevel(SunMap,SunMapSampler,clamp(uv+vec2<f32>(f32(x),f32(y))*stepSize,low,high),0).r);}}
  var visibility=sum/9.0;if(glooper.SunFilter.w>0.0){var blurred=0.0;
    for(var y=-1;y<=1;y+=2){for(var x=-1;x<=1;x+=2){blurred+=step(compare,textureSampleLevel(SunMap,SunMapSampler,clamp(uv+vec2<f32>(f32(x),f32(y))*stepSize*1.5,low,high),0).r);}}
    visibility=mix(visibility,blurred*0.25,glooper.SunFilter.w);}
  return mix(glooper.VsmSettings.z,1.0,visibility);
}
fn sunShadow(position:vec3<f32>,normal:vec3<f32>,light:vec3<f32>)->f32{
  if(glooper.ShadowsEnabled==0){return 1.0;}
  if(!EXTENDED_RENDERING||glooper.CascadeMode==0){return sampleSunTile(0,position,normal,light);}
  let depth=dot(glooper.CascadeViewDepth,vec4<f32>(position,1));if(depth>glooper.CascadeSplits.z){return 1.0;}
  var cascade=2;if(depth<=glooper.CascadeSplits.x){cascade=0;}else if(depth<=glooper.CascadeSplits.y){cascade=1;}
  let end=glooper.CascadeSplits[cascade];var start=0.0;if(cascade>0){start=glooper.CascadeSplits[cascade-1];}
  var amount=sampleSunTile(cascade,position,normal,light);let fade=smoothstep(end-(end-start)*glooper.CascadeSplits.w,end,depth);
  if(fade>0.0){var next=1.0;if(cascade<2){next=sampleSunTile(cascade+1,position,normal,light);}amount=mix(amount,next,fade);}return amount;
}
fn localShadowSample(slot:i32,face:i32,localUV:vec2<f32>)->f32{
  let rect=glooper.PointAtlasRects[slot];let size=i32(rect.z);
  // Atlas rectangles are top-left; projected native local Y is converted exactly once.
  let origin=vec2<i32>(i32(rect.x)+(face%3)*size,i32(rect.y)+(face/3)*size);
  let pixel=clamp(vec2<i32>(floor(vec2<f32>(localUV.x,1.0-localUV.y)*f32(size))),vec2<i32>(0),vec2<i32>(size-1));
  let depths=textureLoad(PointShadowAtlas,origin+pixel,0).rg;return select(depths.g,depths.r,slot==0);
}
fn pointShadow(index:i32,position:vec3<f32>,normal:vec3<f32>,light:vec3<f32>)->f32{
  if(glooper.ShadowsEnabled==0){return 1.0;}let slot=i32(glooper.PointSlots[index].value);if(slot<0){return 1.0;}
  let filtering=glooper.PointFilter[slot];let bias=glooper.PointBias[slot].value;
  let delta=position+normal*bias.x-glooper.PointData[index].xyz;let magnitude=abs(delta);var face:i32;
  if(magnitude.x>=magnitude.y&&magnitude.x>=magnitude.z){face=select(1,0,delta.x>=0.0);}
  else if(magnitude.y>=magnitude.z){face=select(3,2,delta.y>=0.0);}else{face=select(5,4,delta.z>=0.0);}
  let directions=array<vec3<f32>,6>(vec3<f32>(1,0,0),vec3<f32>(-1,0,0),vec3<f32>(0,1,0),vec3<f32>(0,-1,0),vec3<f32>(0,0,1),vec3<f32>(0,0,-1));
  let ups=array<vec3<f32>,6>(vec3<f32>(0,-1,0),vec3<f32>(0,-1,0),vec3<f32>(0,0,1),vec3<f32>(0,0,-1),vec3<f32>(0,-1,0),vec3<f32>(0,-1,0));
  let direction=directions[face];let q=dot(delta,direction);let far=glooper.PointData[index].w;let near=glooper.PointNear;
  if(q<near||q>far){return 1.0;}let right=normalize(cross(ups[face],-direction));let up=cross(-direction,right);
  let uvz=vec3<f32>(vec2<f32>(0.5)+0.5*vec2<f32>(dot(delta,right),dot(delta,up))/q,far/(far-near)-far*near/((far-near)*q));
  if(uvz.z<0.0||uvz.z>1.0){return 1.0;}let texel=glooper.PointTexel[slot];let compare=uvz.z-bias.y-bias.z*(1.0-max(dot(normal,light),0.0));
  let radius=max(filtering.x,0.0)*max(filtering.y,0.0);let distanceScale=mix(0.9,1.2,clamp(length(delta)/far,0.0,1.0));var sum=0.0;
  for(var y=-2;y<=2;y++){for(var x=-2;x<=2;x++){
    let local=clamp(uvz.xy+vec2<f32>(f32(x),f32(y))*texel*radius*0.5*distanceScale,vec2<f32>(texel*0.5),vec2<f32>(1.0-texel*0.5));
    sum+=step(compare,localShadowSample(slot,face,local));}}
  var visibility=sum/25.0;if(filtering.x>=2.0&&filtering.z>0.0){var blurred=0.0;let blurRadius=texel*(0.75+0.2*filtering.x)*max(filtering.w,0.0);
    for(var y=-1;y<=1;y+=2){for(var x=-1;x<=1;x+=2){let local=clamp(uvz.xy+vec2<f32>(f32(x),f32(y))*blurRadius,vec2<f32>(texel*0.5),vec2<f32>(1.0-texel*0.5));blurred+=step(compare,localShadowSample(slot,face,local));}}
    visibility=mix(visibility,blurred*0.25,clamp(filtering.z,0.0,1.0));}
  return mix(glooper.VsmSettings.w,1.0,visibility);
}
fn spotShadow(index:i32,position:vec3<f32>,normal:vec3<f32>,light:vec3<f32>)->f32{
  if(glooper.ShadowsEnabled==0){return 1.0;}let slot=i32(glooper.SpotSlots[index].value);if(slot<0){return 1.0;}
  let filtering=glooper.SpotFilter[slot];let bias=glooper.SpotBias[slot].value;
  let clip=glooper.SpotMatrices[slot]*vec4<f32>(position+normal*bias.x,1);let uvz=clip.xyz/clip.w*0.5+0.5;
  if(any(uvz<vec3<f32>(0))||any(uvz>vec3<f32>(1))){return 1.0;}
  let origin=vec2<f32>(f32(slot%2),f32(slot/2));let texel=2.0/vec2<f32>(textureDimensions(SpotMap));
  let compare=uvz.z-bias.y-bias.z*(1.0-max(dot(normal,light),0.0));var sum=0.0;
  for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){
    let local=clamp(uvz.xy+vec2<f32>(f32(x),f32(y))*texel*max(filtering.x*filtering.y,0.0),texel*0.5,vec2<f32>(1)-texel*0.5);
    sum+=step(compare,textureSampleLevel(SpotMap,SpotMapSampler,(origin+vec2<f32>(local.x,1.0-local.y))*0.5,0).r);}}
  var visibility=sum/9.0;if(filtering.x>=2.0&&filtering.z>0.0){var blurred=0.0;let blurRadius=texel*(0.75+0.2*filtering.x)*max(filtering.w,0.0);
    for(var y=-1;y<=1;y+=2){for(var x=-1;x<=1;x+=2){let local=clamp(uvz.xy+vec2<f32>(f32(x),f32(y))*blurRadius,texel*0.5,vec2<f32>(1)-texel*0.5);
      blurred+=step(compare,textureSampleLevel(SpotMap,SpotMapSampler,(origin+vec2<f32>(local.x,1.0-local.y))*0.5,0).r);}}
    visibility=mix(visibility,blurred*0.25,clamp(filtering.z,0.0,1.0));}return mix(glooper.VsmSettings.w,1.0,visibility);
}
