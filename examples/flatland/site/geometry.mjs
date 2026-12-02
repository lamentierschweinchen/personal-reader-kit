// A small two-dimensional model: an observer sees the nearest ray/edge intersection.
const cross=(a,b)=>a.x*b.y-a.y*b.x;
export function sight({sides=3,rotation=0,samples=241}={}) {
  if(![3,5].includes(sides)||!Number.isFinite(rotation)||rotation < -60||rotation > 60||samples<21)throw new Error('Unsupported sight model.');
  const eye={x:0,y:3.3}, radius=1;
  const points=Array.from({length:sides},(_,i)=>{const a=Math.PI/2+rotation*Math.PI/180+i*2*Math.PI/sides;return {x:radius*Math.cos(a),y:radius*Math.sin(a)};});
  const halfField=32*Math.PI/180, hits=[];
  for(let i=0;i<samples;i++) {
    const angle=-halfField+2*halfField*i/(samples-1),dir={x:Math.sin(angle),y:-Math.cos(angle)};
    let nearest=Infinity;
    for(let j=0;j<points.length;j++) {
      const a=points[j],b=points[(j+1)%points.length],edge={x:b.x-a.x,y:b.y-a.y},from={x:a.x-eye.x,y:a.y-eye.y},den=cross(dir,edge);
      if(Math.abs(den)<1e-10)continue;
      const t=cross(from,edge)/den,u=cross(from,dir)/den;
      if(t>=0&&u>=0&&u<=1)nearest=Math.min(nearest,t);
    }
    hits.push({angle, distance:Number.isFinite(nearest)?nearest:null, light:Number.isFinite(nearest)?Math.exp(-0.8*(nearest-2.3)):0});
  }
  const visible=hits.filter(h=>h.distance!==null);
  return {eye,points,hits,visible, widthDegrees:visible.length ? (visible.at(-1).angle-visible[0].angle)*180/Math.PI : 0};
}
