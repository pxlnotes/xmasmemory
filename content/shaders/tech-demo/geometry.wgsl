// Matrix columns correspond to the canonical native GLSL upload; CPU matrices remain row-vector values.
fn normalMatrix(m:mat4x4<f32>)->mat3x3<f32>{
  let a=m[0].xyz;let b=m[1].xyz;let c=m[2].xyz;
  let determinantValue=dot(a,cross(b,c));
  return mat3x3<f32>(cross(b,c),cross(c,a),cross(a,b))*(1.0/determinantValue);
}
fn worldHandedness(m:mat4x4<f32>)->f32{return select(1.0,-1.0,dot(m[0].xyz,cross(m[1].xyz,m[2].xyz))<0.0);}
fn clipPosition(position:vec4<f32>)->vec4<f32>{return vec4<f32>(position.xy,0.5*position.z+0.5*position.w,position.w);}
