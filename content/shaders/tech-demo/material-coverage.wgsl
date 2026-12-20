// @parameter UvTransform vector4 1 fragment
// @parameter Mapping vector4 1 fragment
// @parameter Variation vector4 1 fragment
// @parameter SurfaceOptions vector4 1 both
// @parameter MappingMode int 1 fragment
// @parameter AtlasRectangle vector4 1 fragment
// @parameter AtlasRepeat vector2 1 fragment
// @parameter TintMaskEnabled int 1 fragment
struct SurfacePoint{
  uv:vec2<f32>,p:vec3<f32>,n:vec3<f32>,uvDx:vec2<f32>,uvDy:vec2<f32>,pDx:vec3<f32>,pDy:vec3<f32>,
}
fn materialNoise(p:vec3<f32>)->f32{return fract(sin(dot(p,vec3<f32>(12.9898,78.233,37.719)))*43758.5453);}
fn materialUV(uv:vec2<f32>)->vec2<f32>{return uv*glooper.UvTransform.xy+glooper.UvTransform.zw;}
fn materialTile(map:texture_2d<f32>,surfaceSampler:sampler,uv:vec2<f32>,dx:vec2<f32>,dy:vec2<f32>)->vec4<f32>{
  if(glooper.AtlasRectangle.z>0.0&&glooper.AtlasRectangle.w>0.0){
    // ModelLoader already flips V. Apply the requested repeat in OBJ space, then return to texture space.
    let atlasMin=glooper.AtlasRectangle.xy;let atlasSize=glooper.AtlasRectangle.zw;
    let objUV=vec2<f32>(uv.x,1.0-uv.y);
    let localUV=(objUV-atlasMin)/atlasSize*glooper.AtlasRepeat;
    let atlasUV=atlasMin+fract(localUV)*atlasSize;
    // Keep derivatives continuous across frac seams to avoid artificial blurry mip bands.
    return textureSampleGrad(map,surfaceSampler,vec2<f32>(atlasUV.x,1.0-atlasUV.y),dx*glooper.AtlasRepeat,dy*glooper.AtlasRepeat);
  }
  let original=textureSampleGrad(map,surfaceSampler,uv,dx,dy);
  if(glooper.Variation.x<=0.0){return original;}
  let tile=floor(uv);let fraction=fract(uv);let f=fraction*fraction*(3.0-2.0*fraction);
  let t1=tile+vec2<f32>(1,0);let t2=tile+vec2<f32>(0,1);let t3=tile+vec2<f32>(1);
  let a=textureSampleGrad(map,surfaceSampler,uv+vec2<f32>(materialNoise(vec3<f32>(tile,0)),materialNoise(vec3<f32>(tile,1)))*7.0,dx,dy);
  let b=textureSampleGrad(map,surfaceSampler,uv+vec2<f32>(materialNoise(vec3<f32>(t1,0)),materialNoise(vec3<f32>(t1,1)))*7.0,dx,dy);
  let c=textureSampleGrad(map,surfaceSampler,uv+vec2<f32>(materialNoise(vec3<f32>(t2,0)),materialNoise(vec3<f32>(t2,1)))*7.0,dx,dy);
  let d=textureSampleGrad(map,surfaceSampler,uv+vec2<f32>(materialNoise(vec3<f32>(t3,0)),materialNoise(vec3<f32>(t3,1)))*7.0,dx,dy);
  return mix(original,mix(mix(a,b,f.x),mix(c,d,f.x),f.y),glooper.Variation.x);
}
fn materialWeights(n:vec3<f32>)->vec3<f32>{let w=pow(abs(n),vec3<f32>(glooper.Mapping.y));return w/max(dot(w,vec3<f32>(1)),0.000001);}
fn materialSample(map:texture_2d<f32>,surfaceSampler:sampler,s:SurfacePoint)->vec4<f32>{
  let scale=glooper.UvTransform.xy;
  if(glooper.MappingMode==0){return materialTile(map,surfaceSampler,materialUV(s.uv),s.uvDx*scale,s.uvDy*scale);}
  let w=materialWeights(s.n);let signs=select(vec3<f32>(-1),vec3<f32>(1),s.n>=vec3<f32>(0));
  let p=s.p*glooper.Mapping.z;let dx=s.pDx*glooper.Mapping.z;let dy=s.pDy*glooper.Mapping.z;
  return materialTile(map,surfaceSampler,materialUV(vec2<f32>(-p.z*signs.x,p.y)),vec2<f32>(-dx.z*signs.x,dx.y)*scale,vec2<f32>(-dy.z*signs.x,dy.y)*scale)*w.x+
    materialTile(map,surfaceSampler,materialUV(vec2<f32>(p.x,-p.z*signs.y)),vec2<f32>(dx.x,-dx.z*signs.y)*scale,vec2<f32>(dy.x,-dy.z*signs.y)*scale)*w.y+
    materialTile(map,surfaceSampler,materialUV(vec2<f32>(p.x*signs.z,p.y)),vec2<f32>(dx.x*signs.z,dx.y)*scale,vec2<f32>(dy.x*signs.z,dy.y)*scale)*w.z;
}
fn materialFade(fade:f32)->f32{return select(fade,1.0-fade,glooper.SurfaceOptions.z>0.5);}
fn materialCoverage(s:SurfacePoint,cutoff:f32,instanceFade:f32)->bool{
  let mask=materialSample(MaskMap,MaskMapSampler,s);
  let alpha=select(select(mask.r,mask.a,glooper.SurfaceOptions.x>0.5),1.0,glooper.TintMaskEnabled!=0);
  let fade=materialFade(instanceFade);
  return alpha>=cutoff&&fade>0.0&&!(fade<1.0&&materialNoise(floor(s.p*64.0))>=fade);
}
