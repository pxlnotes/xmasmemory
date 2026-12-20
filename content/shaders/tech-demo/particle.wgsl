// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter View matrix 1 vertex
// @parameter Projection matrix 1 vertex
// @parameter Controls vector4 1 both
// @parameter WaterBandEnabled int 1 fragment
// @parameter ScreenSize vector2 1 fragment
// @parameter FarPlane float 1 fragment
// @parameter BeamControls vector4 1 fragment
// @parameter Eye vector3 1 fragment
// @parameter Beam vector3 1 fragment
// @resource Atlas 2d 0 float fragment
// @resource SceneDepth 2d 1 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
// INTERIOR_INCLUDE:portal-clip
struct ParticleInput{@location(0) corner:vec2<f32>,@location(1) positionSize:vec4<f32>,@location(2) tint:vec4<f32>,@location(3) shape:vec4<f32>,@location(4) velocity:vec4<f32>,}
struct ParticleOutput{@builtin(position) position:vec4<f32>,@location(0) uv:vec2<f32>,@location(1) color:vec4<f32>,@location(2) distance:f32,@location(3) world:vec3<f32>,@location(4) @interpolate(flat) additive:f32,@location(5) @interpolate(flat) cone:f32,}
@vertex fn vertexMain(input:ParticleInput)->ParticleOutput{
  var result:ParticleOutput;var center=(glooper.View*vec4<f32>(input.positionSize.xyz,1.0)).xyz;
  if(input.velocity.w<0.0){let end=(glooper.View*vec4<f32>(input.velocity.xyz,1.0)).xyz;let direction=end.xy-center.xy;let distanceXY=length(direction);
    var across=vec2<f32>(1,0);if(distanceXY>0.00001){across=vec2<f32>(-direction.y,direction.x)/distanceXY;}let along=input.corner.y+0.5;
    center=mix(center,end,along);center=vec3<f32>(center.xy+across*input.corner.x*input.positionSize.w,center.z);
    result.position=clipPosition(glooper.Projection*vec4<f32>(center,1));result.uv=vec2<f32>((input.corner.x+0.5+input.shape.y)/glooper.Controls.w,0.5);
    result.color=input.tint;result.distance= -center.z;result.world=mix(input.positionSize.xyz,input.velocity.xyz,along);result.additive=1.0;result.cone=0.0;return result;}
  let velocity=(glooper.View*vec4<f32>(input.velocity.xyz,0)).xy;var angle=input.shape.x;
  if(input.velocity.w>0.0&&dot(velocity,velocity)>0.0001){angle=atan2(-velocity.x,velocity.y);}var corner=input.corner*input.positionSize.w;
  corner.y*=1.0+length(velocity)*input.velocity.w;let c=cos(angle);let s=sin(angle);corner=mat2x2<f32>(vec2<f32>(c,s),vec2<f32>(-s,c))*corner;
  center=vec3<f32>(center.xy+corner,center.z);result.position=clipPosition(glooper.Projection*vec4<f32>(center,1));
  result.uv=vec2<f32>((input.corner.x+0.5+input.shape.y)/glooper.Controls.w,input.corner.y+0.5);result.color=input.tint;
  result.distance= -center.z;result.world=input.positionSize.xyz;result.additive=input.shape.z;result.cone=input.shape.w;return result;
}
@fragment fn fragmentMain(input:ParticleOutput)->@location(0) vec4<f32>{
  let uvDx=dpdx(input.uv);let uvDy=dpdy(input.uv);
  if(portalReject(input.world)){discard;}let screen=input.position.xy/glooper.ScreenSize;let scene=textureSampleLevel(SceneDepth,SceneDepthSampler,screen,0.0);
  if(glooper.WaterBandEnabled!=0){let d=input.distance/glooper.FarPlane;if(d<=scene.g||d>scene.b){discard;}}
  let depth=scene.r*glooper.FarPlane;var a=textureSampleGrad(Atlas,AtlasSampler,input.uv,uvDx,uvDy).a*input.color.a*clamp((depth-input.distance)/glooper.Controls.x,0.0,1.0)*clamp((input.distance-1.0)/glooper.Controls.y,0.0,1.0);
  var rgb=input.color.rgb;if(input.cone>0.5){let ray=input.world-glooper.Eye;let d=length(ray);let cone=smoothstep(glooper.BeamControls.w,glooper.BeamControls.z,dot(ray/max(d,0.001),glooper.Beam));
    let illumination=glooper.BeamControls.x*cone*clamp(1.0-d/glooper.BeamControls.y,0.0,1.0);if(input.cone>1.5){a*=illumination;}rgb*=0.15+illumination*3.0;}
  if(a<0.001){discard;}if(glooper.Controls.z>0.5){let glow=clamp(max(rgb.r,max(rgb.g,rgb.b))-1.0,0.0,1.0);return vec4<f32>(a,a*glow,0,a);}
  return vec4<f32>(rgb*a,a*(1.0-input.additive));
}
