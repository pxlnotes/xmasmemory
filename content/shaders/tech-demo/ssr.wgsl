// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter View matrix 1 fragment
// @parameter Projection matrix 1 fragment
// @parameter RaySettings vector4 1 fragment
// @parameter RayTuning vector4 1 fragment
// @parameter FarPlane float 1 fragment
// @parameter MaxSteps int 1 fragment
// @parameter MarchSettings vector4 1 fragment
// @parameter ThicknessSettings vector4 1 fragment
// @parameter FresnelBias float 1 fragment
// @resource Source 2d 0 float fragment
// @resource AlbedoBuffer 2d 1 float fragment
// @resource NormalBuffer 2d 2 float fragment
// @resource PositionBuffer 2d 3 float fragment
// @resource DepthBuffer 2d 4 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
fn project(p:vec3<f32>)->vec2<f32>{let c=glooper.Projection*vec4<f32>(p,1);let uv=c.xy/c.w*0.5+0.5;return vec2<f32>(uv.x,1.0-uv.y);}
fn ssrWeight(a:f32)->f32{if(a<0.0){return 0.0;}return clamp(a-select(3.0,1.0,a<2.5),0.0,1.0);}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let uv=input.uv;let original=textureSampleLevel(Source,SourceSampler,uv,0).rgb;
  let position=textureSampleLevel(PositionBuffer,PositionBufferSampler,uv,0);let nr=textureSampleLevel(NormalBuffer,NormalBufferSampler,uv,0);
  let materialWeight=ssrWeight(position.a);if(materialWeight<=glooper.MarchSettings.w||nr.a>=glooper.RaySettings.w||textureSampleLevel(DepthBuffer,DepthBufferSampler,uv,0).r>=1.0){return vec4<f32>(original,1);}
  var p=(glooper.View*vec4<f32>(position.xyz,1)).xyz;let n=normalize((glooper.View*vec4<f32>(nr.xyz*2.0-1.0,0)).xyz);
  let direction=reflect(normalize(p),n);p+=n*glooper.RaySettings.z;let stride=glooper.RaySettings.y*mix(glooper.MarchSettings.x,glooper.MarchSettings.y,nr.a);var last=0.0;
  for(var i=1;i<=glooper.MaxSteps;i++){
    let travel=f32(i)*stride;if(travel>glooper.RaySettings.x){break;}let ray=p+direction*travel;if(ray.z>=-1.0){break;}
    var u=project(ray);if(any(u<=vec2<f32>(0))||any(u>=vec2<f32>(1))){break;}
    let depth=textureSampleLevel(DepthBuffer,DepthBufferSampler,u,0).r*glooper.FarPlane;let delta= -ray.z-depth;
    let thickness=glooper.RaySettings.z*mix(glooper.ThicknessSettings.x,glooper.ThicknessSettings.y,nr.a)+travel*(glooper.ThicknessSettings.z+glooper.ThicknessSettings.w*nr.a);
    if(depth<glooper.FarPlane&&delta>=0.0&&delta<thickness){
      var low=last;var high=travel;for(var j=0;j<i32(glooper.MarchSettings.z);j++){let mid=(low+high)*0.5;let q=p+direction*mid;
        if(-q.z>textureSampleLevel(DepthBuffer,DepthBufferSampler,project(q),0).r*glooper.FarPlane){high=mid;}else{low=mid;}}
      u=project(p+direction*high);if(ssrWeight(textureSampleLevel(PositionBuffer,PositionBufferSampler,u,0).a)<=0.0){last=travel;continue;}
      let edge=clamp(min(min(u.x,u.y),min(1.0-u.x,1.0-u.y))*glooper.RayTuning.x,0.0,1.0);
      let confidence=edge*(1.0-travel/glooper.RaySettings.x)*(1.0-nr.a/glooper.RaySettings.w)*(1.0-delta/thickness);
      let nv=max(dot(n,normalize(-p)),0.0);let albedo=textureSampleLevel(AlbedoBuffer,AlbedoBufferSampler,uv,0);let f0=mix(vec3<f32>(0.04),albedo.rgb,albedo.a);
      let f=mix(f0+(vec3<f32>(1)-f0)*pow(1.0-nv,5.0),vec3<f32>(1),glooper.FresnelBias);let weight=confidence*glooper.RayTuning.y*materialWeight;
      if(weight>glooper.RayTuning.w){return vec4<f32>(original+textureSampleLevel(Source,SourceSampler,u,0).rgb*f*weight,1);}return vec4<f32>(original,1);
    }
    last=travel;
  }
  return vec4<f32>(original,1);
}
