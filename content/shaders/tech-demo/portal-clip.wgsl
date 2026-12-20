// @parameter PortalClipMode int 1 fragment
// @parameter PortalPlane vector4 1 fragment
// @parameter PortalOpening vector4 1 fragment
// @parameter PortalEye vector3 1 fragment
fn portalOpening(p:vec3<f32>)->bool{
  return abs(p.x-glooper.PortalOpening.x)<=glooper.PortalOpening.z&&p.y>=glooper.PortalOpening.y&&p.y<=glooper.PortalOpening.w;
}
fn portalReject(p:vec3<f32>)->bool{
  if(glooper.PortalClipMode==0){return false;}
  let side=dot(vec4<f32>(p,1.0),glooper.PortalPlane);
  if(glooper.PortalClipMode==2){return side>0.0;}
  if(side<0.0){return false;}
  let delta=p-glooper.PortalEye;let denominator=dot(delta,glooper.PortalPlane.xyz);
  if(abs(denominator)<0.000001){return false;}
  let t=-dot(vec4<f32>(glooper.PortalEye,1.0),glooper.PortalPlane)/denominator;
  return t>=0.0&&t<=1.0&&portalOpening(glooper.PortalEye+delta*t);
}
