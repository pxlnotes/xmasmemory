// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter CameraPosition vector3 1 fragment
// @resource WaterMask 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:portal-clip
// INTERIOR_INCLUDE:water-waves
// INTERIOR_INCLUDE:water-vertex
@fragment fn fragmentMain(input:WaterOutput)->@location(0) vec2<f32>{
  let uvDx=dpdx(input.uv);let uvDy=dpdy(input.uv);
  if(portalReject(input.world)){discard;}var coverage=textureSampleGrad(WaterMask,WaterMaskSampler,input.uv,uvDx,uvDy).r;
  if(glooper.WaterWave.w>1.5){coverage*=(1.0-smoothstep(420.0,480.0,shoreDistance(input.world.xz)))*(1.0-smoothstep(380.0,490.0,length(input.world-glooper.CameraPosition)));
    coverage*=smoothstep(0.0,0.25,max(input.world.y-bedHeight(input.world.xz),0.0));}
  if(coverage<0.001){discard;}return vec2<f32>(input.depth,coverage);
}
