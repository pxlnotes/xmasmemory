fn materialMappedNormal(uv:vec2<f32>,dx:vec2<f32>,dy:vec2<f32>)->vec3<f32>{
  let sampled=materialTile(NormalMap,NormalMapSampler,uv,dx,dy).xyz*2.0-1.0;
  return normalize(vec3<f32>(sampled.xy*vec2<f32>(glooper.Mapping.x,glooper.Mapping.x*glooper.NormalY),sampled.z));
}
fn materialNormal(s:SurfacePoint,tangent:vec3<f32>,bitangent:vec3<f32>)->vec3<f32>{
  if(glooper.NormalEnabled==0){return s.n;}
  let scale=glooper.UvTransform.xy;
  if(glooper.MappingMode==0){
    let t=normalize(tangent-s.n*dot(s.n,tangent));let b=normalize(cross(s.n,t))*select(1.0,-1.0,dot(cross(s.n,t),bitangent)<0.0);
    return normalize(mat3x3<f32>(t,b,s.n)*materialMappedNormal(materialUV(s.uv),s.uvDx*scale,s.uvDy*scale));
  }
  let w=materialWeights(s.n);let signs=select(vec3<f32>(-1),vec3<f32>(1),s.n>=vec3<f32>(0));
  let p=s.p*glooper.Mapping.z;let dx=s.pDx*glooper.Mapping.z;let dy=s.pDy*glooper.Mapping.z;
  let x=materialMappedNormal(materialUV(vec2<f32>(-p.z*signs.x,p.y)),vec2<f32>(-dx.z*signs.x,dx.y)*scale,vec2<f32>(-dy.z*signs.x,dy.y)*scale);
  let y=materialMappedNormal(materialUV(vec2<f32>(p.x,-p.z*signs.y)),vec2<f32>(dx.x,-dx.z*signs.y)*scale,vec2<f32>(dy.x,-dy.z*signs.y)*scale);
  let z=materialMappedNormal(materialUV(vec2<f32>(p.x*signs.z,p.y)),vec2<f32>(dx.x*signs.z,dx.y)*scale,vec2<f32>(dy.x*signs.z,dy.y)*scale);
  let nx=vec3<f32>(x.z*abs(s.n.x)*signs.x,x.y+s.n.y,-x.x*signs.x+s.n.z);
  let ny=vec3<f32>(y.x+s.n.x,y.z*s.n.y,-y.y*signs.y+s.n.z);
  let nz=vec3<f32>(z.x*signs.z+s.n.x,z.y+s.n.y,z.z*s.n.z);
  return normalize(nx*w.x+ny*w.y+nz*w.z);
}
fn materialAlbedo(s:SurfacePoint)->vec3<f32>{
  var color=materialSample(AlbedoMap,AlbedoMapSampler,s).rgb;
  if(glooper.Mapping.w!=1.0){var secondary=s;secondary.uv*=glooper.Mapping.w;secondary.p*=glooper.Mapping.w;
    secondary.uvDx*=glooper.Mapping.w;secondary.uvDy*=glooper.Mapping.w;secondary.pDx*=glooper.Mapping.w;secondary.pDy*=glooper.Mapping.w;
    color=mix(color,materialSample(AlbedoMap,AlbedoMapSampler,secondary).rgb,0.5);}
  if(glooper.Variation.y>0.0){let cell=s.p*glooper.Variation.z;let base=floor(cell);let fraction=fract(cell);let f=fraction*fraction*(3.0-2.0*fraction);
    let noise=mix(mix(materialNoise(base),materialNoise(base+vec3<f32>(1,0,0)),f.x),mix(materialNoise(base+vec3<f32>(0,0,1)),materialNoise(base+vec3<f32>(1,0,1)),f.x),f.z);
    color*=mix(1.0,mix(0.7,1.3,noise),glooper.Variation.y);}
  if(glooper.TintMaskEnabled!=0){
    return mix(color,color*glooper.MaterialTint,materialSample(MaskMap,MaskMapSampler,s).r);
  }
  return color*glooper.MaterialTint;
}
fn materialOrm(s:SurfacePoint)->vec3<f32>{
  let sampled=materialSample(RoughnessMap,RoughnessMapSampler,s);
  if(glooper.SurfaceOptions.w>0.5){return sampled.rgb;}
  return vec3<f32>(1.0,sampled.r,materialSample(MetallicMap,MetallicMapSampler,s).r);
}
