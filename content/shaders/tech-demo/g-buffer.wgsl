// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter World matrix 1 vertex
// @parameter View matrix 1 vertex
// @parameter Projection matrix 1 vertex
// @parameter FarPlane float 1 vertex
// @parameter MaterialFactors vector2 1 both
// @parameter MaterialTint vector3 1 fragment
// @parameter NormalY float 1 fragment
// @parameter AlphaCutoff float 1 fragment
// @parameter NormalEnabled int 1 fragment
// @parameter EmissiveColor vector3 1 fragment
// @parameter EmissiveIntensity float 1 fragment
// @parameter GlowColor vector3 1 fragment
// @parameter GlowIntensity float 1 fragment
// @parameter GlowUsesEmissionMap int 1 fragment
// @parameter SurfaceControls vector2 1 fragment
// @parameter EnvironmentStrength vector2 1 fragment
// @resource AlbedoMap 2d 0 float fragment
// @resource NormalMap 2d 1 float fragment
// @resource RoughnessMap 2d 2 float fragment
// @resource MetallicMap 2d 3 float fragment
// @resource MaskMap 2d 4 float fragment
// @resource EmissiveMap 2d 5 float fragment
// @resource ShoreWetMap 2d 6 float fragment
// @resource ResidueFoamMap 2d 7 float fragment
// @parameter ShoreWetEnabled int 1 fragment
// @parameter WetSurfaceControls vector4 1 fragment
// @parameter ResidueSurfaceControls vector4 1 fragment
// @parameter ResiduePatternControls vector4 1 fragment
// @parameter ResidueEdgeDepth float 1 fragment
// @parameter ResidueTint vector3 1 fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:portal-clip
// INTERIOR_INCLUDE:material-coverage
// INTERIOR_INCLUDE:material-surface
// INTERIOR_INCLUDE:water-waves
const EXTENDED_RENDERING:bool = true;
struct VertexInput{
  @location(0) position:vec3<f32>,@location(1) normal:vec3<f32>,@location(2) uv:vec2<f32>,@location(3) tangent:vec4<f32>,
  // INTERIOR_INSTANCED_INPUT
}
struct VertexOutput{
  @builtin(position) position:vec4<f32>,@location(0) worldPosition:vec3<f32>,@location(1) worldNormal:vec3<f32>,
  @location(2) worldTangent:vec3<f32>,@location(3) worldBitangent:vec3<f32>,@location(4) uv:vec2<f32>,
  @location(5) linearDepth:f32,@location(6) @interpolate(flat) instanceParameters:vec4<f32>,
}
struct GBufferOutput{
  @location(0) albedo:vec4<f32>,@location(1) normal:vec4<f32>,@location(2) position:vec4<f32>,
  @location(3) emissive:vec4<f32>,@location(4) depth:f32,@location(5) glow:vec4<f32>,
}
@vertex fn vertexMain(input:VertexInput)->VertexOutput{
  // INTERIOR_WORLD
  var output:VertexOutput;
  // INTERIOR_INSTANCE_PARAMETERS
  let world=worldMatrix*vec4<f32>(input.position,1);let view=glooper.View*world;
  let rotation=mat3x3<f32>(worldMatrix[0].xyz,worldMatrix[1].xyz,worldMatrix[2].xyz);
  let n=normalize(normalMatrix(worldMatrix)*input.normal);var t=rotation*input.tangent.xyz;
  if(dot(t,t)<0.00001){t=cross(select(vec3<f32>(0,1,0),vec3<f32>(0,0,1),abs(n.y)>0.99),n);}
  t=normalize(t-n*dot(n,t));output.worldPosition=world.xyz;output.worldNormal=n;output.worldTangent=t;
  output.worldBitangent=cross(n,t)*select(1.0,-1.0,input.tangent.w<0.0);
  if(EXTENDED_RENDERING){output.worldBitangent*=worldHandedness(worldMatrix);}
  output.uv=input.uv;output.linearDepth=clamp(-view.z/glooper.FarPlane,0.0,1.0);
  output.position=clipPosition(glooper.Projection*view);return output;
}
@fragment fn fragmentMain(input:VertexOutput)->GBufferOutput{
  let n=normalize(input.worldNormal);
  // Derivatives precede coverage/portal discard; all subsequent samples use explicit gradients.
  let s=SurfacePoint(input.uv,input.worldPosition,n,dpdx(input.uv),dpdy(input.uv),dpdx(input.worldPosition),dpdy(input.worldPosition));
  if(portalReject(s.p)){discard;}
  var output:GBufferOutput;var orm:vec3<f32>;var normal=n;var emission:vec3<f32>;
  if(EXTENDED_RENDERING){
    if(!materialCoverage(s,glooper.AlphaCutoff,input.instanceParameters.z)){discard;}
    orm=materialOrm(s);normal=materialNormal(s,input.worldTangent,input.worldBitangent);
    output.albedo=vec4<f32>(materialAlbedo(s),clamp(input.instanceParameters.y*orm.b,0.0,1.0));
    emission=materialSample(EmissiveMap,EmissiveMapSampler,s).rgb;
  }else{
    let maskSample=textureSampleGrad(MaskMap,MaskMapSampler,s.uv,s.uvDx,s.uvDy);
    let maskValue=maskSample.r;
    let coverage=select(maskValue,maskSample.a,glooper.SurfaceOptions.x>0.5&&glooper.SurfaceOptions.w<0.5);
    if(glooper.TintMaskEnabled==0&&coverage<glooper.AlphaCutoff){discard;}
    if(glooper.NormalEnabled!=0){
      let t=normalize(input.worldTangent-n*dot(n,input.worldTangent));
      let b=normalize(cross(n,t))*select(1.0,-1.0,dot(cross(n,t),input.worldBitangent)<0.0);
      let mapped=textureSampleGrad(NormalMap,NormalMapSampler,s.uv,s.uvDx,s.uvDy).xyz*2.0-1.0;
      normal=normalize(mat3x3<f32>(t,b,n)*vec3<f32>(mapped.x,mapped.y*glooper.NormalY,mapped.z));
    }
    orm=vec3<f32>(1,textureSampleGrad(RoughnessMap,RoughnessMapSampler,s.uv,s.uvDx,s.uvDy).r,textureSampleGrad(MetallicMap,MetallicMapSampler,s.uv,s.uvDx,s.uvDy).r);
    let baseColor=textureSampleGrad(AlbedoMap,AlbedoMapSampler,s.uv,s.uvDx,s.uvDy).rgb;
    let tintWeight=select(1.0,maskValue,glooper.TintMaskEnabled!=0);
    output.albedo=vec4<f32>(mix(baseColor,baseColor*glooper.MaterialTint,tintWeight),clamp(input.instanceParameters.y*orm.b,0.0,1.0));
    emission=textureSampleGrad(EmissiveMap,EmissiveMapSampler,s.uv,s.uvDx,s.uvDy).rgb;
  }
  output.normal=vec4<f32>(normal*0.5+0.5,clamp(input.instanceParameters.x*orm.g,0.04,1.0));
  output.position=vec4<f32>(s.p,select(3.0,1.0,glooper.SurfaceControls.y>0.5)+glooper.SurfaceControls.x);
  output.emissive=vec4<f32>(emission*glooper.EmissiveColor*glooper.EmissiveIntensity,glooper.EnvironmentStrength.x*orm.r);
  output.depth=input.linearDepth;var glow=glooper.GlowColor*glooper.GlowIntensity;
  if(glooper.GlowUsesEmissionMap!=0){glow*=emission;}
  output.glow=vec4<f32>(glow,glooper.EnvironmentStrength.y*orm.r);
  if(glooper.ShoreWetEnabled!=0){
    let delta=s.p.xz-(glooper.WaterOceanBounds.xy+glooper.WaterOceanBounds.zw)*0.5;
    let distance=shoreDistance(s.p.xz);let radius2=max(dot(delta,delta),0.000001);
    let wetUv=vec2<f32>(atan2(delta.y,delta.x)/6.28318530718+0.5,(distance-glooper.WetSurfaceControls.x)/glooper.WetSurfaceControls.y);
    let angleGradient=vec2<f32>(-delta.y,delta.x)/(radius2*6.28318530718);let distanceGradient=shoreGradient(s.p.xz)/glooper.WetSurfaceControls.y;
    let wetDx=vec2<f32>(dot(angleGradient,s.pDx.xz),dot(distanceGradient,s.pDx.xz));let wetDy=vec2<f32>(dot(angleGradient,s.pDy.xz),dot(distanceGradient,s.pDy.xz));
    var coast=vec4<f32>(0.0);if(wetUv.y>=0.0&&wetUv.y<=1.0){coast=textureSampleGrad(ShoreWetMap,ShoreWetMapSampler,wetUv,wetDx,wetDy);}
    let wet=coast.r*glooper.ResidueSurfaceControls.x;output.albedo=vec4<f32>(output.albedo.rgb*mix(1.0,glooper.WetSurfaceControls.z,wet),output.albedo.a);
    output.normal.a=mix(output.normal.a,min(output.normal.a,glooper.WetSurfaceControls.w),wet);
    if(glooper.ResidueSurfaceControls.y>0.5){
      let scaleA=glooper.ResiduePatternControls.x;let scaleB=glooper.ResiduePatternControls.y;let rotation=mat2x2<f32>(vec2<f32>(0.8,-0.6),vec2<f32>(0.6,0.8));
      let a=textureSampleGrad(ResidueFoamMap,ResidueFoamMapSampler,s.p.xz*scaleA,s.pDx.xz*scaleA,s.pDy.xz*scaleA).r;
      let b=textureSampleGrad(ResidueFoamMap,ResidueFoamMapSampler,rotation*s.p.xz*scaleB,rotation*s.pDx.xz*scaleB,rotation*s.pDy.xz*scaleB).r;
      let pattern=smoothstep(glooper.ResiduePatternControls.z,glooper.ResiduePatternControls.w,clamp(a*0.72+b*0.55,0.0,1.0));
      let exposed=smoothstep(0.0,glooper.ResidueEdgeDepth,-coast.a);let residue=smoothstep(0.0,1.0,coast.g)*pattern*exposed*glooper.ResidueSurfaceControls.z;
      output.albedo=vec4<f32>(mix(output.albedo.rgb,glooper.ResidueTint,residue),output.albedo.a);output.normal.a=mix(output.normal.a,glooper.ResidueSurfaceControls.w,residue);
    }
  }
  return output;
}
