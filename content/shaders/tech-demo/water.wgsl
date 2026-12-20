// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter ViewportSize vector2 1 fragment
// @parameter WaterPuddleSurface vector2 1 fragment
// @parameter WaterTint vector3 1 fragment
// @parameter WaterOptics vector4 1 fragment
// @parameter WaterSwitches vector4 1 fragment
// @parameter WaterNormalY float 1 fragment
// @parameter WaterSurfaceId int 1 fragment
// @parameter WaterBlendMode int 1 fragment
// @parameter WaterRippleCount int 1 fragment
// @parameter WaterRippleSurface int 1 fragment
// @parameter WaterRipples vector4 32 fragment
// @parameter WaterRippleControls vector4 1 fragment
// @parameter WaterFoamParts vector3 1 fragment
// @parameter WaterViewRight vector3 1 fragment
// @parameter WaterViewUp vector3 1 fragment
// @resource WaterNormal0 2d 0 float fragment
// @resource WaterNormal1 2d 1 float fragment
// @resource WaterFoam 2d 2 float fragment
// @resource OpaquePosition 2d 3 float fragment
// @resource WaterMask 2d 4 float fragment
// @resource OpaqueScene 2d 5 float fragment
// @resource OpaqueDepth 2d 6 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:portal-clip
// INTERIOR_INCLUDE:light-inputs
// INTERIOR_INCLUDE:brdf
// INTERIOR_INCLUDE:environment-lighting
// INTERIOR_INCLUDE:water-waves
// INTERIOR_INCLUDE:water-vertex
const EXTENDED_RENDERING:bool = true;
@fragment fn fragmentMain(input:WaterOutput)->@location(0) vec4<f32>{
  // Capture material gradients before coverage/depth rejection; preserve native mip filtering.
  let ocean=glooper.WaterWave.w>1.5;let puddle=glooper.WaterWave.w>0.5&&glooper.WaterWave.w<1.5;
  let detailTime=glooper.WaterTime*select(1.0,glooper.WaterOceanShape.w,ocean);
  let uv0=input.world.xz*select(glooper.WaterWave.z,0.055*glooper.WaterOceanShape.z,ocean)+vec2<f32>(0.025,0.011)*detailTime;
  let uv1=input.world.xz*select(glooper.WaterWave.z*1.73,0.115*glooper.WaterOceanShape.z,ocean)+vec2<f32>(-0.018,0.029)*detailTime;
  let a=textureSampleGrad(WaterNormal0,WaterNormal0Sampler,uv0,dpdx(uv0),dpdy(uv0)).xyz*2.0-1.0;
  let b=textureSampleGrad(WaterNormal1,WaterNormal1Sampler,uv1,dpdx(uv1),dpdy(uv1)).xyz*2.0-1.0;
  let foamPosition=input.world.xz;
  let foamUvA=foamPosition*select(0.095,0.038,ocean)+vec2<f32>(0.035,-0.020)*detailTime+select(vec2<f32>(0.0),vec2<f32>(a.x,b.y)*0.08,ocean);
  let foamUvB=select(foamPosition*0.190,mat2x2<f32>(vec2<f32>(0.8,-0.6),vec2<f32>(0.6,0.8))*foamPosition*0.061,ocean)+vec2<f32>(-0.025,0.041)*detailTime+select(vec2<f32>(0.0),vec2<f32>(b.x,a.y)*0.06,ocean);
  let foamDxA=dpdx(foamUvA);let foamDyA=dpdy(foamUvA);let foamDxB=dpdx(foamUvB);let foamDyB=dpdy(foamUvB);
  if(portalReject(input.world)){discard;}let screen=input.position.xy/glooper.ViewportSize;let band=textureSampleLevel(WaterMask,WaterMaskSampler,screen,0.0);
  if(i32(floor(band.a))!=glooper.WaterSurfaceId||abs(input.depth-band.g)>0.000002){discard;}
  let coverage=fract(band.a)*2.0;let opaqueDepth=textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,screen,0.0).r;if(opaqueDepth+0.000001<input.depth){discard;}
  let floorPosition=textureSampleLevel(OpaquePosition,OpaquePositionSampler,screen,0.0).xyz;
  var depth=select(glooper.WaterOptics.w,max(input.world.y-floorPosition.y,0.0),opaqueDepth<0.9999);depth=min(depth,glooper.WaterOptics.w);
  if(ocean){depth=min(depth,max(input.world.y-bedHeight(input.world.xz),0.0));}
  let detail=normalize(vec3<f32>(a.x+b.x,(a.z+b.z)*0.5,(a.y+b.y)*glooper.WaterNormalY));var n=normalize(input.normal+detail*glooper.WaterWave.y);
  for(var i=0;i<glooper.WaterRippleCount;i+=1){if(i32(glooper.WaterRipples[i].w)==glooper.WaterRippleSurface){let delta=input.world.xz-glooper.WaterRipples[i].xy;let distance=length(delta);let age=glooper.WaterRipples[i].z;
    let ring=(distance-age*glooper.WaterRippleControls.x)/glooper.WaterRippleControls.z;let slope=ring*exp(-ring*ring)*max(1.0-age/glooper.WaterRippleControls.y,0.0)*glooper.WaterRippleControls.w;
    n=normalize(n+vec3<f32>(delta.x,0,delta.y)/max(distance,0.001)*slope);}}
  let v=normalize(glooper.CameraPosition-input.world);if(dot(n,v)<0.0){n= -n;}let roughness=glooper.WaterOptics.x;let nv=max(dot(n,v),0.0001);let fresnel=0.02+0.98*pow(1.0-nv,5.0);
  var bodyColor=glooper.WaterTint;if(ocean){bodyColor=mix(vec3<f32>(0,199,173)/255.0,vec3<f32>(5,51,76)/255.0,clamp(depth/7.5,0.0,1.0));bodyColor=mix(bodyColor,vec3<f32>(1,8,20)/255.0,clamp(depth/28.0,0.0,1.0));}
  var absorption=exp(-vec3<f32>(0.28,0.08,0.055)*depth*glooper.WaterOptics.y);if(ocean){absorption*=1.0-smoothstep(0.0,8.0,depth);}
  let lightingAlbedo=select(bodyColor,bodyColor*(vec3<f32>(1.0)-absorption),ocean);var sum=vec3<f32>(0.0);
  if(glooper.WaterBlendMode!=1){
    if(glooper.IblEnabled!=0&&glooper.WaterSwitches.x>0.5){let direction=reflect(-v,n);let local=input.world-glooper.ProbePosition;
      let q=abs(local)/max(glooper.ProbeExtents,vec3<f32>(0.001));let weight=clamp(1.0-max(q.x,max(q.y,q.z)),0.0,1.0);var corrected=direction;
      if(glooper.ProbeSettings.x>0.5&&all(abs(local)<glooper.ProbeExtents)){let safe=select(vec3<f32>(0.00001),sign(direction)*max(abs(direction),vec3<f32>(0.00001)),direction!=vec3<f32>(0.0));
        let hit=max((glooper.ProbeExtents-local)/safe,(-glooper.ProbeExtents-local)/safe);corrected=local+direction*min(hit.x,min(hit.y,hit.z));}
      let radiance=mix(textureSampleLevel(GlobalSpecularIbl,GlobalSpecularIblSampler,direction,roughness*glooper.IblMaxMip).rgb,textureSampleLevel(SpecularIbl,SpecularIblSampler,corrected,roughness*glooper.IblMaxMip).rgb,weight);
      let diffuse=mix(textureSampleLevel(GlobalDiffuseIbl,GlobalDiffuseIblSampler,n,0.0).rgb,textureSampleLevel(DiffuseIbl,DiffuseIblSampler,n,0.0).rgb,weight*glooper.ProbeSettings.y);
      let lut=textureSampleLevel(BrdfMap,BrdfMapSampler,vec2<f32>(nv,1.0-roughness),0.0).rg;
      sum=styleEnvironment(radiance*(fresnel*lut.x+lut.y)*glooper.IblStrength.y*select(1.0,0.82,ocean)+diffuse*lightingAlbedo*glooper.IblStrength.x);}
    // Water is not a shadow receiver in the canonical scene; no shadow samplers or passes are introduced here.
    for(var i=0;i<glooper.DirectionCount;i+=1){let l=normalize(-glooper.DirectionData[i].value);let c=glooper.DirectionColor[i];
      sum+=brdf(lightingAlbedo,0.0,roughness,n,v,l,c.rgb*c.a,select(vec2<f32>(1.0),glooper.DirectionContribution[i].value,EXTENDED_RENDERING));}
    for(var i=0;i<glooper.PointCount;i+=1){let delta=glooper.PointData[i].xyz-input.world;let d=length(delta);let l=delta/max(d,0.0001);let c=glooper.PointColor[i];
      sum+=brdf(lightingAlbedo,0.0,roughness,n,v,l,c.rgb*c.a*falloff(d,glooper.PointData[i].w),select(vec2<f32>(1.0),glooper.PointContribution[i].value,EXTENDED_RENDERING));}
    for(var i=0;i<glooper.SpotCount;i+=1){let delta=glooper.SpotData[i].xyz-input.world;let d=length(delta);let l=delta/max(d,0.0001);let c=glooper.SpotColor[i];let cones=glooper.SpotCone[i].value;
      let cone=clamp((dot(-l,normalize(glooper.SpotDirection[i].value))-cones.y)/max(cones.x-cones.y,0.0001),0.0,1.0);
      sum+=brdf(lightingAlbedo,0.0,roughness,n,v,l,c.rgb*c.a*falloff(d,glooper.SpotData[i].w)*cone*cone,select(vec2<f32>(1.0),glooper.SpotContribution[i].value,EXTENDED_RENDERING));}
    sum+=styleRim(n,v);}
  var foam=0.0;if(glooper.WaterSwitches.z>0.5&&dot(glooper.WaterFoamParts,vec3<f32>(1.0))>0.0){
    let noiseA=textureSampleGrad(WaterFoam,WaterFoamSampler,foamUvA,foamDxA,foamDyA).r;let noiseB=textureSampleGrad(WaterFoam,WaterFoamSampler,foamUvB,foamDxB,foamDyB).r;let noise=clamp(noiseA*0.72+noiseB*0.55,0.0,1.0);
    let sceneDepth=abs(dot(floorPosition-input.world,cross(glooper.WaterViewRight,glooper.WaterViewUp)));
    let contact=select(0.0,smoothstep(0.18,0.98,1.0-clamp(sceneDepth/0.75,0.0,1.0))*glooper.WaterFoamParts.y,opaqueDepth<0.9999);
    if(ocean){let shore=smoothstep(0.05,0.95,1.0-clamp(depth/3.0,0.0,1.0))*glooper.WaterFoamParts.x;
      let waveHeight01=clamp(0.5+0.5*(input.world.y-glooper.WaterOceanLevel)/max(glooper.WaterWave.x,0.001),0.0,1.0);let crest=smoothstep(0.73,0.94,waveHeight01)*glooper.WaterFoamParts.z;
      let pattern=smoothstep(0.10,0.85,noise);foam=clamp((shore*1.85*pattern+contact*1.65*pattern+crest*0.75*noise)*0.25,0.0,0.95);
    }else{foam=contact*noise*0.4;}}
  var displaced=screen;if(glooper.WaterSwitches.y>0.5){var fade=select(clamp(depth,0.0,1.0),smoothstep(0.0,0.6,depth)*(1.0-clamp(depth/5.5,0.0,1.0)),ocean);
    if(puddle){fade=max(fade,glooper.WaterPuddleSurface.y)*coverage;}
    // Eye-up is the opposite of attachment row direction.
    let offset=vec2<f32>(dot(glooper.WaterViewRight,n),-dot(glooper.WaterViewUp,n))*select(glooper.WaterOptics.z,1.45*0.028,ocean)*fade;
    displaced=clamp(screen+clamp(offset,vec2<f32>(-glooper.WaterOptics.z),vec2<f32>(glooper.WaterOptics.z)),vec2<f32>(0.001),vec2<f32>(0.999));
    if(textureSampleLevel(OpaqueDepth,OpaqueDepthSampler,displaced,0.0).r<input.depth){displaced=screen;}}
  let transmission=absorption*select(1.0,glooper.WaterPuddleSurface.x,puddle)*(1.0-fresnel);let scattering=bodyColor*(vec3<f32>(1.0)-absorption)+sum;let foamColor=vec3<f32>(222,252,255)/255.0;
  if(glooper.WaterBlendMode==1){return vec4<f32>(mix(vec3<f32>(1.0),transmission*(1.0-foam),coverage),1.0);}
  if(glooper.WaterBlendMode==2){return vec4<f32>(mix(scattering,foamColor,foam)*coverage,1.0);}
  let background=textureSampleLevel(OpaqueScene,OpaqueSceneSampler,screen,0.0).rgb;let transmitted=textureSampleLevel(OpaqueScene,OpaqueSceneSampler,displaced,0.0).rgb;
  let result=mix(transmitted*transmission+scattering,foamColor,foam);return vec4<f32>(mix(background,result,coverage),1.0);
}
