// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter ProxyBounds vector4 1 vertex
// @parameter ProxyDepth float 1 vertex
// @glooper-declarations
// INTERIOR_INCLUDE:geometry
struct ProxyInput{@location(0) position:vec3<f32>,}
@vertex fn vertexMain(input:ProxyInput)->@builtin(position) vec4<f32>{
  let uv=input.position.xy*0.5+0.5;return clipPosition(vec4<f32>(mix(glooper.ProxyBounds.xy,glooper.ProxyBounds.zw,uv),glooper.ProxyDepth,1.0));}
@fragment fn fragmentMain()->@location(0) vec4<f32>{return vec4<f32>(0.0);}
