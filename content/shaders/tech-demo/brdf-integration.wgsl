// GLOOPER_WEBGPU_LAYOUT_V1
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
fn radicalInverse(value:u32)->f32{var v=value;var result=0.0;var weight=0.5;for(var i=0;i<16;i++){result+=f32(v%2u)*weight;v/=2u;weight*=0.5;}return result;}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec2<f32>{
  let nv=max(input.uv.x,0.0001);let roughness=max(1.0-input.uv.y,0.04);let a=roughness*roughness;
  let v=vec3<f32>(sqrt(1.0-nv*nv),0,nv);var sum=vec2<f32>(0);
  for(var i=0u;i<128u;i++){
    let xi=vec2<f32>((f32(i)+0.5)/128.0,radicalInverse(i));let phi=6.28318530718*xi.x;
    let ct=sqrt((1.0-xi.y)/(1.0+(a*a-1.0)*xi.y));let st=sqrt(max(0.0,1.0-ct*ct));
    let h=vec3<f32>(cos(phi)*st,sin(phi)*st,ct);let l=normalize(2.0*dot(v,h)*h-v);
    let nl=max(l.z,0.0);let nh=max(h.z,0.0001);let vh=max(dot(v,h),0.0);let k=a*0.5;
    if(nl>0.0){let g=(nv/(nv*(1.0-k)+k))*(nl/(nl*(1.0-k)+k));let visible=g*vh/(nh*nv);let f=pow(1.0-vh,5.0);sum+=vec2<f32>(1.0-f,f)*visible;}
  }
  return sum/128.0;
}
