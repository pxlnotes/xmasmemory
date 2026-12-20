// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter InverseViewProjection matrix 1 fragment
// @parameter CameraPosition vector3 1 fragment
// @parameter SkyMode int 1 fragment
// @parameter CloudEnabled int 1 fragment
// @parameter SkyParameters vector4 1 fragment
// @parameter CloudRect vector4 1 fragment
// @parameter CloudTransform vector4 1 fragment
// @parameter CloudControls vector4 1 fragment
// @parameter CloudLayer vector4 1 fragment
// @parameter CloudSkyControls vector4 1 fragment
// @parameter SkyZenith vector3 1 fragment
// @parameter SkyHorizon vector3 1 fragment
// @parameter SkyGround vector3 1 fragment
// @parameter CloudBright vector3 1 fragment
// @parameter CloudShadow vector3 1 fragment
// @resource DepthBuffer 2d 0 float fragment
// @resource SkyCube cube 1 float fragment
// @resource SunMap 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
fn skyDensity(p:vec2<f32>)->f32{
  let uv=p*glooper.CloudTransform.xy+glooper.CloudTransform.zw;
  let a=textureSampleLevel(SunMap,SunMapSampler,glooper.CloudRect.xy+fract(uv)*glooper.CloudRect.zw,0).r;
  let b=textureSampleLevel(SunMap,SunMapSampler,glooper.CloudRect.xy+fract(uv*3.0)*glooper.CloudRect.zw,0).r;
  let value=clamp((mix(a,b,glooper.CloudLayer.y)-0.5)*glooper.CloudControls.w+0.5,0.0,1.0);
  return pow(smoothstep(1.0-glooper.CloudControls.y-glooper.CloudControls.z,1.0-glooper.CloudControls.y+glooper.CloudControls.z,value),glooper.CloudLayer.w);
}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  if(textureSampleLevel(DepthBuffer,DepthBufferSampler,input.uv,0).r<1.0){discard;}
  let clip=vec2<f32>(input.uv.x*2.0-1.0,1.0-input.uv.y*2.0);let world=glooper.InverseViewProjection*vec4<f32>(clip,1,1);
  let direction=normalize(world.xyz/world.w-glooper.CameraPosition);let c=cos(glooper.SkyParameters.y);let s=sin(glooper.SkyParameters.y);
  let rotated=vec3<f32>(c*direction.x+s*direction.z,direction.y,-s*direction.x+c*direction.z);var color:vec3<f32>;
  if(glooper.SkyMode==0){color=textureSampleLevel(SkyCube,SkyCubeSampler,rotated,glooper.SkyParameters.z).rgb;}
  else{color=mix(glooper.SkyHorizon,select(glooper.SkyGround,glooper.SkyZenith,direction.y>0.0),pow(abs(direction.y),0.6));}
  color=mix(color,glooper.SkyHorizon,glooper.SkyParameters.w*pow(1.0-abs(direction.y),8.0))*glooper.SkyParameters.x;
  if(glooper.CloudEnabled!=0&&direction.y>0.0001){let t=(glooper.CloudLayer.x-glooper.CameraPosition.y)/direction.y;
    if(t>0.0){let cover=skyDensity((glooper.CameraPosition+direction*t).xz);let alpha=cover*glooper.CloudLayer.z*smoothstep(0.0,glooper.CloudSkyControls.x,direction.y);
      color=mix(color,mix(glooper.CloudBright,glooper.CloudShadow,cover)*glooper.SkyParameters.x,alpha);}}
  return vec4<f32>(color,1);
}
