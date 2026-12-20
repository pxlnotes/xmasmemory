// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter World matrix 1 vertex
// @parameter View matrix 1 both
// @parameter Projection matrix 1 vertex
// @parameter FarPlane float 1 vertex
// @parameter MaterialFactors vector2 1 fragment
// @parameter ViewportSize vector2 1 fragment
// @parameter MaterialTint vector3 1 fragment
// @parameter NormalY float 1 fragment
// @parameter NormalEnabled int 1 fragment
// @parameter Opacity float 1 fragment
// @parameter ReflectionStrength float 1 fragment
// @parameter RefractionScale float 1 fragment
// @parameter WaterBandEnabled int 1 fragment
// @parameter EmissiveColor vector3 1 fragment
// @parameter EmissiveIntensity float 1 fragment
// @parameter GlowColor vector3 1 fragment
// @parameter GlowIntensity float 1 fragment
// @parameter GlowUsesEmissionMap int 1 fragment
// @parameter SurfaceControls vector2 1 fragment
// @parameter EnvironmentStrength vector2 1 fragment
// @parameter CloudReceiverStrength float 1 fragment
// @resource AlbedoMap 2d 0 float fragment
// @resource NormalMap 2d 1 float fragment
// @resource RoughnessMap 2d 2 float fragment
// @resource MetallicMap 2d 3 float fragment
// @resource MaskMap 2d 4 float fragment
// @resource OpaqueScene 2d 5 float fragment
// @resource OpaqueDepth 2d 6 float fragment
// @resource EmissiveMap 2d 10 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:portal-clip
// INTERIOR_INCLUDE:material-coverage
// INTERIOR_INCLUDE:material-surface
// INTERIOR_INCLUDE:light-inputs
// INTERIOR_INCLUDE:lighting-inputs
// INTERIOR_INCLUDE:shadow-sampling
// INTERIOR_INCLUDE:brdf
// INTERIOR_INCLUDE:light-evaluation
// INTERIOR_INCLUDE:environment-lighting
const EXTENDED_RENDERING:bool = true;
struct VertexInput{@location(0) position:vec3<f32>,@location(1) normal:vec3<f32>,@location(2) uv:vec2<f32>,@location(3) tangent:vec4<f32>,}
struct VertexOutput{
  @builtin(position) position:vec4<f32>,@location(0) worldPosition:vec3<f32>,@location(1) worldNormal:vec3<f32>,
  @location(2) worldTangent:vec3<f32>,@location(3) worldBitangent:vec3<f32>,@location(4) uv:vec2<f32>,@location(5) linearDepth:f32,
}
struct ForwardOutput{
  @location(0) color:vec4<f32>,
  // INTERIOR_BLOOM_FIELDS
}
@vertex fn vertexMain(input:VertexInput)->VertexOutput{
  let world=glooper.World*vec4<f32>(input.position,1);let view=glooper.View*world;
  let rotation=mat3x3<f32>(glooper.World[0].xyz,glooper.World[1].xyz,glooper.World[2].xyz);
  let n=normalize(normalMatrix(glooper.World)*input.normal);var t=rotation*input.tangent.xyz;
  if(dot(t,t)<0.00001){t=cross(select(vec3<f32>(0,1,0),vec3<f32>(0,0,1),abs(n.y)>0.99),n);}
  t=normalize(t-n*dot(n,t));var output:VertexOutput;
  output.worldPosition=world.xyz;output.worldNormal=n;output.worldTangent=t;output.worldBitangent=cross(n,t)*select(1.0,-1.0,input.tangent.w<0.0);
  output.uv=input.uv;output.linearDepth=clamp(-view.z/glooper.FarPlane,0.0,1.0);output.position=clipPosition(glooper.Projection*view);return output;
}
@fragment fn fragmentMain(input:VertexOutput)->ForwardOutput{
  let v=normalize(glooper.CameraPosition-input.worldPosition);let original=normalize(input.worldNormal);
  let geometryNormal=select(original,-original,dot(original,v)<0.0);
  let surface=SurfacePoint(input.uv,input.worldPosition,geometryNormal,dpdx(input.uv),dpdy(input.uv),dpdx(input.worldPosition),dpdy(input.worldPosition));
  let screen=input.position.xy/glooper.ViewportSize;
  if(portalReject(surface.p)){discard;}
  if(glooper.WaterBandEnabled!=0){let band=textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,screen,0);if(input.linearDepth<=band.g||input.linearDepth>band.b){discard;}}
  var n=geometryNormal;var orm:vec3<f32>;var albedo:vec3<f32>;var emissionSample:vec3<f32>;var mask:f32;
  if(EXTENDED_RENDERING){
    n=materialNormal(surface,input.worldTangent,input.worldBitangent);orm=materialOrm(surface);albedo=materialAlbedo(surface);
    emissionSample=materialSample(EmissiveMap,EmissiveMapSampler,surface).rgb;
    let m=materialSample(MaskMap,MaskMapSampler,surface);mask=select(m.r,m.a,glooper.SurfaceOptions.x>0.5);
    mask=select(1.0,mask,glooper.Variation.w>0.5&&glooper.TintMaskEnabled==0)*materialFade(glooper.SurfaceOptions.y);
  }else{
    if(glooper.NormalEnabled!=0){let t=normalize(input.worldTangent-n*dot(n,input.worldTangent));
      let b=normalize(cross(n,t))*select(1.0,-1.0,dot(cross(n,t),input.worldBitangent)<0.0);
      let mapped=textureSampleGrad(NormalMap,NormalMapSampler,surface.uv,surface.uvDx,surface.uvDy).xyz*2.0-1.0;
      n=normalize(mat3x3<f32>(t,b,n)*vec3<f32>(mapped.x,mapped.y*glooper.NormalY,mapped.z));}
    orm=vec3<f32>(1,textureSampleGrad(RoughnessMap,RoughnessMapSampler,surface.uv,surface.uvDx,surface.uvDy).r,textureSampleGrad(MetallicMap,MetallicMapSampler,surface.uv,surface.uvDx,surface.uvDy).r);
    let baseColor=textureSampleGrad(AlbedoMap,AlbedoMapSampler,surface.uv,surface.uvDx,surface.uvDy).rgb;
    emissionSample=textureSampleGrad(EmissiveMap,EmissiveMapSampler,surface.uv,surface.uvDx,surface.uvDy).rgb;
    mask=textureSampleGrad(MaskMap,MaskMapSampler,surface.uv,surface.uvDx,surface.uvDy).r;
    albedo=mix(baseColor,baseColor*glooper.MaterialTint,select(1.0,mask,glooper.TintMaskEnabled!=0));
    mask=select(mask,1.0,glooper.TintMaskEnabled!=0);
  }
  let metallic=clamp(orm.b*glooper.MaterialFactors.x,0.0,1.0);let roughness=clamp(orm.g*glooper.MaterialFactors.y,0.04,1.0);
  let emission=emissionSample*glooper.EmissiveColor*glooper.EmissiveIntensity;
  var sum=emission+environmentLighting(surface.p,n,v,albedo,metallic,roughness,vec2<f32>(glooper.EnvironmentStrength.x,glooper.ReflectionStrength*glooper.EnvironmentStrength.y)*orm.r);
  sum+=directLighting(surface.p,n,v,albedo,metallic,roughness,glooper.SurfaceControls.y>0.5,glooper.CloudReceiverStrength);
  let viewNormal=(glooper.View*vec4<f32>(n,0)).xy;
  var refracted=clamp(screen+vec2<f32>(viewNormal.x,-viewNormal.y)*glooper.RefractionScale,vec2<f32>(0.001),vec2<f32>(0.999));
  if(textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,refracted,0).r<input.linearDepth){refracted=screen;}
  let background=textureSampleLevel(OpaqueScene,OpaqueSceneSampler,screen,0).rgb;
  let transmission=textureSampleLevel(OpaqueScene,OpaqueSceneSampler,refracted,0).rgb*mix(vec3<f32>(1),albedo,0.15);
  let alpha=clamp(glooper.Opacity*mask,0.0,1.0);var output:ForwardOutput;
  output.color=vec4<f32>(sum+(transmission-background)*(1.0-alpha)/max(alpha,0.001),alpha);
  var glow=glooper.GlowColor*glooper.GlowIntensity;if(glooper.GlowUsesEmissionMap!=0){glow*=emissionSample;}
  // INTERIOR_BLOOM_WRITE
  return output;
}
