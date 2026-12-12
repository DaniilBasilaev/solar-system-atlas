// JPL, Keplerian elements and rates, table 1. Distances in au, angles in degrees.
const J2000 = Date.UTC(2000,0,1,12), DAY = 86400000, RAD = Math.PI/180, TAU = Math.PI*2;
const {sin,cos,sqrt,hypot,abs,min,max,round,floor,atan2} = Math;
const clamp = (v,lo,hi) => min(hi,max(lo,v));
const elements = [
 null,
 [0.38709927,0.20563593,7.00497902,252.25032350,77.45779628,48.33076593,0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081],
 [0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255,0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],
 [1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0.0,0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0.0],
 [1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],
 [5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],
 [9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794],
 [19.18916464,0.04725744,0.77263783,313.23810451,170.95427630,74.01692503,-0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589],
 [30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664]
];
const radii = [0,.206,.296,.382,.466,.635,.755,.88,1];
function orbit(i,days,linear=false) {
  const d=elements[i], t=days/36525;
  const a=d[0]+t*d[6], e=d[1]+t*d[7], inc=(d[2]+t*d[8])*RAD;
  const peri=(d[4]+t*d[10])*RAD, node=(d[5]+t*d[11])*RAD;
  const w=peri-node, M=((d[3]+t*d[9])*RAD-peri)%TAU;
  let E=M;
  for(let k=0;k<6;k++) E-=(E-e*sin(E)-M)/(1-e*cos(E));
  const A=linear?a/30.07:radii[i], B=A*sqrt(1-e*e);
  const c=cos(w), s=sin(w), n=cos(node), m=sin(node), h=cos(inc), v=sin(inc);
  const u=[A*(c*n-s*m*h),A*(c*m+s*n*h),A*s*v];
  const b=[B*(-s*n-c*m*h),B*(-s*m+c*n*h),B*c*v];
  return {E,e,u,b,au:a*(1-e*cos(E))};
}
function axes(yaw,alt,roll) {
  const a=cos(yaw), b=sin(yaw), h=sin(alt), v=cos(alt), c=cos(roll), s=sin(roll);
  return ([x,y,z])=>{
    const f=a*x-b*y, t=b*x+a*y, g=-t*h-z*v;
    return {x:c*f-s*g, y:s*f+c*g, z:z*h-t*v};
  };
}
function project(o,transform) {
  const u=transform(o.u), v=transform(o.b), f=cos(o.E)-o.e, g=sin(o.E);
  return {x:f*u.x+g*v.x, y:f*u.y+g*v.y, z:f*u.z+g*v.z, u,v, e:o.e, E:o.E, au:o.au};
}
