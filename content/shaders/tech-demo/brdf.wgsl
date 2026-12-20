fn styleEnvironment(light:vec3<f32>)->vec3<f32>{
  if(!EXTENDED_RENDERING||glooper.StyleEnabled==0){return light;}
  let luminance=dot(light,vec3<f32>(0.2126,0.7152,0.0722));return mix(light,vec3<f32>(luminance),glooper.EnvironmentStyle.x)*glooper.EnvironmentStyle.y;
}
fn styleRim(n:vec3<f32>,v:vec3<f32>)->vec3<f32>{
  if(!EXTENDED_RENDERING||glooper.StyleEnabled==0||glooper.RimStyle.w==0.0){return vec3<f32>(0);}
  let rim=pow(1.0-max(dot(n,v),0.0),glooper.RimStyle.z);return glooper.RimColor*glooper.RimStyle.w*smoothstep(glooper.RimStyle.x-glooper.RimStyle.y,glooper.RimStyle.x+glooper.RimStyle.y,rim);
}
fn brdf(albedo:vec3<f32>,metallic:f32,roughness:f32,n:vec3<f32>,v:vec3<f32>,l:vec3<f32>,radiance:vec3<f32>,contribution:vec2<f32>)->vec3<f32>{
  let nl=max(dot(n,l),0.0);let nv=max(dot(n,v),0.0001);if(nl<=0.0){return vec3<f32>(0);}
  let hv=v+l;let h=hv*inverseSqrt(max(dot(hv,hv),0.000001));let nh=max(dot(n,h),0.0);let vh=max(dot(v,h),0.0);
  let a=roughness*roughness;let a2=a*a;let denominator=nh*nh*(a2-1.0)+1.0;let distribution=a2/max(PI*denominator*denominator,0.000001);
  let k=(roughness+1.0)*(roughness+1.0)/8.0;let visibility=(nv/(nv*(1.0-k)+k))*(nl/(nl*(1.0-k)+k));
  let f0=mix(vec3<f32>(0.04),albedo,metallic);let fresnel=f0+(vec3<f32>(1)-f0)*pow(1.0-vh,5.0);
  let specular=distribution*visibility*fresnel/max(4.0*nl*nv,0.0001);let diffuse=(vec3<f32>(1)-fresnel)*(1.0-metallic)*albedo/PI;
  if(EXTENDED_RENDERING&&glooper.StyleEnabled!=0){
    var band=mix(glooper.DiffuseLow,glooper.DiffuseMiddle,smoothstep(glooper.DiffuseStyle.x-glooper.DiffuseStyle.z,glooper.DiffuseStyle.x+glooper.DiffuseStyle.z,nl));
    band=mix(band,glooper.DiffuseHigh,smoothstep(glooper.DiffuseStyle.y-glooper.DiffuseStyle.z,glooper.DiffuseStyle.y+glooper.DiffuseStyle.z,nl));
    let diffuseLighting=mix(diffuse*nl,diffuse*band,glooper.DiffuseStyle.w);
    let highlight=smoothstep(glooper.SpecularStyle.x-glooper.SpecularStyle.y,glooper.SpecularStyle.x+glooper.SpecularStyle.y,nh);
    let specularLighting=mix(specular*nl,glooper.SpecularTint*highlight*glooper.SpecularStyle.z,glooper.SpecularStyle.w);
    return (diffuseLighting*contribution.x+specularLighting*contribution.y)*radiance;
  }
  return (diffuse*contribution.x+specular*contribution.y)*radiance*nl;
}
fn falloff(distanceToLight:f32,radius:f32)->f32{let window=clamp(1.0-distanceToLight/max(radius,0.0001),0.0,1.0);return window*window;}
