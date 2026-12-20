// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @parameter Settings vector4 1 fragment
// @parameter Flags vector2 1 fragment
// @parameter Tint vector3 1 fragment
// @parameter Lift vector3 1 fragment
// @parameter Gain vector3 1 fragment
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  var c=max(textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb,vec3<f32>(0.0));
  if(glooper.Flags.x>0.0){c*=glooper.Parameters.x;c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),vec3<f32>(0.0),vec3<f32>(1.0));}
  if(glooper.Flags.y>0.0){let l=dot(c,vec3<f32>(0.2126,0.7152,0.0722));c=mix(vec3<f32>(l),c,glooper.Parameters.y);
    c=(c-0.5)*glooper.Parameters.z+0.5;c=mix(c,c*c*(3.0-2.0*c),glooper.Settings.x);
    c=pow(max(c,vec3<f32>(0.0)),vec3<f32>(1.0/glooper.Parameters.w));c=(c*glooper.Gain+glooper.Lift)*glooper.Tint;}
  return vec4<f32>(c,1.0);
}
