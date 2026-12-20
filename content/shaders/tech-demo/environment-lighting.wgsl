// @parameter IblEnabled int 1 fragment
// @parameter ProbePosition vector3 1 fragment
// @parameter ProbeExtents vector3 1 fragment
// @parameter ProbeSettings vector2 1 fragment
// @parameter IblStrength vector2 1 fragment
// @parameter IblMaxMip float 1 fragment
// @resource GlobalDiffuseIbl cube 11 float fragment
// @resource GlobalSpecularIbl cube 12 float fragment
// @resource DiffuseIbl cube 13 float fragment
// @resource SpecularIbl cube 14 float fragment
// @resource BrdfMap 2d 15 float fragment
fn environmentLighting(position:vec3<f32>,n:vec3<f32>,v:vec3<f32>,albedo:vec3<f32>,metallic:f32,roughness:f32,strength:vec2<f32>)->vec3<f32>{
  if(glooper.IblEnabled==0){return vec3<f32>(0);}
  let nv=max(dot(n,v),0.0);let f0=mix(vec3<f32>(0.04),albedo,metallic);
  let f=f0+(max(vec3<f32>(1.0-roughness),f0)-f0)*pow(1.0-nv,5.0);
  let globalDirection=reflect(-v,n);var direction=globalDirection;let local=position-glooper.ProbePosition;
  let normalizedDistance=abs(local)/max(glooper.ProbeExtents,vec3<f32>(0.00001));
  let localWeight=clamp(1.0-max(normalizedDistance.x,max(normalizedDistance.y,normalizedDistance.z)),0.0,1.0);
  if(glooper.ProbeSettings.x>0.5&&all(abs(local)<=glooper.ProbeExtents)){
    var safe=sign(direction)*max(abs(direction),vec3<f32>(0.00001));safe=select(vec3<f32>(0.00001),safe,safe!=vec3<f32>(0));
    let hits=max((glooper.ProbeExtents-local)/safe,(-glooper.ProbeExtents-local)/safe);direction=local+direction*min(hits.x,min(hits.y,hits.z));
  }
  let irradiance=mix(textureSampleLevel(GlobalDiffuseIbl,GlobalDiffuseIblSampler,n,0).rgb,textureSampleLevel(DiffuseIbl,DiffuseIblSampler,n,0).rgb,
    localWeight*clamp(glooper.ProbeSettings.y,0.0,1.0));
  let diffuse=irradiance*albedo*(1.0-metallic)*(vec3<f32>(1)-f);
  // BRDF is a rendered target: perceptual roughness increases from its bottom edge in the native LUT.
  let lut=textureSampleLevel(BrdfMap,BrdfMapSampler,vec2<f32>(nv,1.0-roughness),0).rg;
  let radiance=mix(textureSampleLevel(GlobalSpecularIbl,GlobalSpecularIblSampler,globalDirection,roughness*glooper.IblMaxMip).rgb,
    textureSampleLevel(SpecularIbl,SpecularIblSampler,direction,roughness*glooper.IblMaxMip).rgb,localWeight);
  let specular=radiance*(f*lut.x+lut.y);
  return styleEnvironment(diffuse*glooper.IblStrength.x*strength.x+specular*glooper.IblStrength.y*strength.y);
}
