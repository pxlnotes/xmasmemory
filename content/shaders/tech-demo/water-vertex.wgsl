// @parameter View matrix 1 vertex
// @parameter Projection matrix 1 vertex
// @parameter FarPlane float 1 vertex
struct WaterInput{@location(0) position:vec3<f32>,@location(2) uv:vec2<f32>,}
struct WaterOutput{@builtin(position) position:vec4<f32>,@location(0) world:vec3<f32>,@location(1) normal:vec3<f32>,@location(2) uv:vec2<f32>,@location(3) depth:f32,}
@vertex fn vertexMain(input:WaterInput)->WaterOutput{
  let surface=waterSurface(input.position,input.uv);let eye=glooper.View*vec4<f32>(surface.position,1.0);var result:WaterOutput;
  result.world=surface.position;result.normal=surface.normal;result.uv=input.uv;result.depth=clamp(-eye.z/glooper.FarPlane,0.0,1.0);result.position=clipPosition(glooper.Projection*eye);return result;
}
