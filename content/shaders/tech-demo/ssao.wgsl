// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter View matrix 1 fragment
// @parameter Projection matrix 1 fragment
// @parameter Kernel vector3 16 fragment
// @parameter Settings vector4 1 fragment
// @parameter Sampling vector3 1 fragment
// @resource PositionBuffer 2d 0 float fragment
// @resource NormalBuffer 2d 1 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) f32{
  let world=textureSampleLevel(PositionBuffer,PositionBufferSampler,input.uv,0);if(world.a< -1.5){return 1.0;}
  let position=(glooper.View*vec4<f32>(world.xyz,1)).xyz;
  let normal=normalize((glooper.View*vec4<f32>(textureSampleLevel(NormalBuffer,NormalBufferSampler,input.uv,0).xyz*2.0-1.0,0)).xyz);
  let pixel=vec2<f32>(input.position.x,f32(textureDimensions(PositionBuffer).y)-input.position.y);
  let tile=floor(pixel)-floor(floor(pixel)/glooper.Sampling.z)*glooper.Sampling.z;
  let angle=fract(sin(dot(tile,vec2<f32>(12.9898,78.233)))*43758.5453)*6.2831853;
  let randomVector=vec3<f32>(cos(angle),sin(angle),0);var t=randomVector-normal*dot(randomVector,normal);
  if(dot(t,t)<0.0001){t=cross(normal,select(vec3<f32>(0,1,0),vec3<f32>(0,0,1),abs(normal.z)<0.99));}
  t=normalize(t);let basis=mat3x3<f32>(t,cross(normal,t),normal);var sum=0.0;
  for(var i=0;i<16;i++){if(i>=i32(glooper.Sampling.x)){break;}
    let samplePosition=position+basis*glooper.Kernel[i].value*glooper.Settings.x*glooper.Sampling.y;
    let clip=glooper.Projection*vec4<f32>(samplePosition,1);var uv=clip.xy/clip.w*0.5+0.5;uv.y=1.0-uv.y;
    if(clip.w<=0.0||any(uv<vec2<f32>(0))||any(uv>vec2<f32>(1))){continue;}
    let sampleWorld=textureSampleLevel(PositionBuffer,PositionBufferSampler,uv,0);if(sampleWorld.a< -1.5){continue;}
    let depth=(glooper.View*vec4<f32>(sampleWorld.xyz,1)).z;let range=smoothstep(0.0,1.0,glooper.Settings.x/max(abs(position.z-depth),0.0001));
    sum+=select(0.0,1.0,depth>=samplePosition.z+glooper.Settings.y)*range;
  }
  return pow(clamp(1.0-sum/glooper.Sampling.x*glooper.Settings.z,0.0,1.0),glooper.Settings.w);
}
