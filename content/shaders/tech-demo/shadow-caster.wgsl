// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter World matrix 1 vertex
// @parameter LightViewProjection matrix 1 vertex
// @parameter MaterialFactors vector2 1 vertex
// @parameter AlphaCutoff float 1 fragment
// @parameter DepthOnly int 1 fragment
// @resource MaskMap 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:material-coverage
const EXTENDED_RENDERING:bool = true;
struct VertexInput{
  @location(0) position:vec3<f32>,@location(1) normal:vec3<f32>,@location(2) uv:vec2<f32>,
  // INTERIOR_INSTANCED_INPUT
}
struct VertexOutput{
  @builtin(position) position:vec4<f32>,@location(0) worldPosition:vec3<f32>,@location(1) worldNormal:vec3<f32>,
  @location(2) uv:vec2<f32>,@location(3) @interpolate(flat) instanceParameters:vec4<f32>,
}
@vertex fn vertexMain(input:VertexInput)->VertexOutput{
  // INTERIOR_WORLD
  var output:VertexOutput;
  // INTERIOR_INSTANCE_PARAMETERS
  let world=worldMatrix*vec4<f32>(input.position,1);output.worldPosition=world.xyz;
  output.worldNormal=normalize(normalMatrix(worldMatrix)*input.normal);output.uv=input.uv;
  output.position=clipPosition(glooper.LightViewProjection*world);return output;
}
@fragment fn fragmentMain(input:VertexOutput)->@location(0) vec2<f32>{
  let depth=input.position.z;let slope=vec2<f32>(dpdx(depth),dpdy(depth));
  let s=SurfacePoint(input.uv,input.worldPosition,normalize(input.worldNormal),dpdx(input.uv),dpdy(input.uv),dpdx(input.worldPosition),dpdy(input.worldPosition));
  if(EXTENDED_RENDERING){if(!materialCoverage(s,glooper.AlphaCutoff,input.instanceParameters.z)){discard;}}
  else{
    let maskSample=textureSampleGrad(MaskMap,MaskMapSampler,s.uv,s.uvDx,s.uvDy);
    let coverage=select(maskSample.r,maskSample.a,glooper.SurfaceOptions.x>0.5&&glooper.SurfaceOptions.w<0.5);
    if(coverage<glooper.AlphaCutoff){discard;}
  }
  if(glooper.DepthOnly!=0){return vec2<f32>(depth);}
  return vec2<f32>(depth,depth*depth+0.25*dot(slope,slope));
}
