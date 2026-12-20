// @parameter PortalPlane vector4 1 fragment
// @parameter PortalOpening vector4 1 fragment
// @parameter PortalEye vector3 1 fragment
// @parameter PortalOffset vector3 1 fragment
// @parameter PortalInverseViewProjection matrix 1 fragment
fn portalSelect(uv:vec2<f32>,sourcePosition:vec4<f32>)->bool{
  let farPoint=glooper.PortalInverseViewProjection*vec4<f32>(uv.x*2.0-1.0,1.0-uv.y*2.0,1.0,1.0);
  let direction=normalize(farPoint.xyz/farPoint.w-glooper.PortalEye);let denominator=dot(direction,glooper.PortalPlane.xyz);
  if(denominator<=0.000001){return false;}let distance= -dot(vec4<f32>(glooper.PortalEye,1.0),glooper.PortalPlane)/denominator;
  if(distance<0.0){return false;}let hit=glooper.PortalEye+direction*distance;
  if(abs(hit.x-glooper.PortalOpening.x)>glooper.PortalOpening.z||hit.y<glooper.PortalOpening.y||hit.y>glooper.PortalOpening.w){return false;}
  if(sourcePosition.w>=0.0&&dot(sourcePosition.xyz-glooper.PortalEye,direction)<distance){return false;}
  return true;
}
