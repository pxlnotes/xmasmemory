// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Face int 1 fragment
// @parameter DiffuseMode int 1 fragment
// @parameter Roughness float 1 fragment
// @resource InputCube cube 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
fn radicalInverse(value:u32)->f32{var v=value;var result=0.0;var weight=0.5;for(var i=0;i<16;i++){result+=f32(v%2u)*weight;v/=2u;weight*=0.5;}return result;}
fn faceDirection(uv:vec2<f32>)->vec3<f32>{
  let p=uv*2.0-1.0;
  switch glooper.Face{
    case 0:{return normalize(vec3<f32>(1,-p.y,-p.x));}case 1:{return normalize(vec3<f32>(-1,-p.y,p.x));}
    case 2:{return normalize(vec3<f32>(p.x,1,p.y));}case 3:{return normalize(vec3<f32>(p.x,-1,-p.y));}
    case 4:{return normalize(vec3<f32>(p.x,-p.y,1));}default:{return normalize(vec3<f32>(-p.x,-p.y,-1));}
  }
}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let n=faceDirection(input.uv);let up=select(vec3<f32>(1,0,0),vec3<f32>(0,0,1),abs(n.z)<0.999);
  let tangent=normalize(cross(up,n));let bitangent=cross(n,tangent);var sum=vec3<f32>(0);var weight=0.0;
  for(var i=0u;i<128u;i++){
    let xi=vec2<f32>((f32(i)+0.5)/128.0,radicalInverse(i));let phi=6.28318530718*xi.x;let a=max(glooper.Roughness*glooper.Roughness,0.0001);
    let ct=select(sqrt((1.0-xi.y)/(1.0+(a*a-1.0)*xi.y)),sqrt(1.0-xi.y),glooper.DiffuseMode!=0);let st=sqrt(max(0.0,1.0-ct*ct));
    let h=normalize(tangent*cos(phi)*st+bitangent*sin(phi)*st+n*ct);let l=select(normalize(2.0*dot(n,h)*h-n),h,glooper.DiffuseMode!=0);
    let w=select(max(dot(n,l),0.0),1.0,glooper.DiffuseMode!=0);if(w>0.0){sum+=textureSampleLevel(InputCube,InputCubeSampler,l,0).rgb*w;weight+=w;}
  }
  return vec4<f32>(sum/max(weight,0.0001),1);
}
