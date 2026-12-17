(() => {
  const figure = document.querySelector('.philosophy-weft');
  if (!figure) return;
  const photo = figure.querySelector('img');
  const canvas = figure.querySelector('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi,v));
  const smooth = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const {sin,cos,PI,hypot} = Math;

  // Coordinates of the loose yarn in the original 1536 x 1024 composition.
  // The stitch and the first few millimetres are always part of the photograph.
  const knots = [
    [718,596],[740,579],[770,566],[815,555],[864,542],[912,523],
    [951,498],[991,462],[1024,419],[1054,366],[1085,304],
    [1114,262],[1153,227],[1196,198],[1244,182],[1297,172],
    [1345,177],[1382,193],[1424,213],[1454,214],[1475,190],[1469,146]
  ];
  // Resample a 3D rest curve by arc length, including the end falling out of focus.
  function makeSpine(){
    const curve=knots.map(([x,y],i)=>[x,y,-.65*i-185*smooth(10,21,i)]);
    const path=[curve[0]];
    for(let k=0;k<curve.length-1;k++){
      const a=curve[Math.max(0,k-1)],b=curve[k],c=curve[k+1],d=curve[Math.min(curve.length-1,k+2)];
      for(let j=1;j<=48;j++){
        const t=j/48;
        path.push(b.map((v,i)=>v+.5*t*(c[i]-a[i]+t*(2*a[i]-5*v+4*c[i]-d[i]+t*(3*v-3*c[i]+d[i]-a[i])))));
      }
    }
    const span=[0];
    for(let i=1;i<path.length;i++)span.push(span[i-1]+hypot(...path[i].map((x,k)=>x-path[i-1][k])));
    const n=Math.ceil(span.at(-1)/3.12),nodes=[];
    for(let i=0,k=1;i<=n;i++){
      const s=i/n,l=span.at(-1)*s;
      while(k<span.length-1 && l>span[k])k++;
      const u=(l-span[k-1])/(span[k]-span[k-1]);
      const [x,y,z]=path[k-1].map((x,j)=>x+u*(path[k][j]-x));
      const prev=nodes[i-1];
      nodes.push({s,l,x,y,z,dx:i?x-prev.x:0,dy:i?y-prev.y:0,dz:i?z-prev.z:0});
    }
    return nodes;
  }

  function makeYarn(ctx){
    const spine=makeSpine(), n=spine.length;
    const left=696, w=1536-left,h=704;
    const frame=ctx.createImageData(w,h),rgba=frame.data;
    const zbuf=new Float32Array(w*h);
    // Only the air above the selvedge is opaque here. Fade into the studio's
    // brown-black falloff, leaving the woven edge and all sewn stitches untouched.
    const plate=new Uint8ClampedArray(rgba.length);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i+left,k=(j*w+i)*4;
      const edge=608+Math.min(35,(x-750)*.54);
      const alpha=smooth(721,753,x)*smooth(edge+9,edge-15,j);
      const light=clamp(.77-.48*(i/w)**1.6+.39*j/h-.22*(1-j/h)**4-.28*i*j/(w*h));
      plate[k]=7+18*light;plate[k+1]=3+11*light;plate[k+2]=1+8*light;
      plate[k+3]=255*alpha;
    }

    // Three plies, each with a core and fine fibres wound around it. The
    // flyaways have individual lengths and heights above the yarn surface.
    let seed=1337;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const strands=[];
    function strand(start,end,offset){
      const data=[];
      for(let i=start;i<=end;i++){
        const p=spine[i];
        const f=(i-start)/(end-start);
        data.push(...offset(p.l,p.s,f));
      }
      strands.push({start,end,data:new Float32Array(data)});
    }
    const twist=l=>-.051*l+.25*sin(.039*l)+.14*sin(.08*l)+.23;
    const radius=l=>5.95+.47*sin(.047*l)+.33*sin(.19*l);
    for(let ply=0;ply<3;ply++) {
      const phase=l=>twist(l)+ply*2*PI/3;
      strand(0,n-1,l=>[5.22*cos(phase(l)),5.22*sin(phase(l)),radius(l),.81]);
      for(let j=0;j<14;j++){
        const off=random()*2*PI,dye=.55+.65*random(),rad=.86+.26*random(),fuzz=.3+.47*random();
        strand(0,n-1,(l,s)=>{
          const a=phase(l),b=off+.066*l+.21*sin(l*.23+off);
          const r=radius(l)*rad+.41*sin(l*.43+j);
          return [5.22*cos(a)+r*cos(b),5.22*sin(a)+r*sin(b),fuzz,dye];
        });
      }
    }
    for(let j=0;j<130;j++){
      const start=Math.floor(random()*(n-10)*.82);
      const end=Math.min(n-1,start+15+Math.floor(random()*42));
      const lift=2+random()**3*33,side=random()<.64?-1:1,angle=random()*6;
      const dye=.23+random()*.49,width=.18+random()*.29;
      strand(start,end,(l,s,t)=>{
        const bow=sin(PI*t), r=9.1+lift*bow*bow;
        return [side*(r+1.95*sin(l*.112+angle)+.51*sin(l*.55+angle)),8*sin(l*.04+angle)+4*bow,width*(.3+.7*bow),dye];
      });
    }
    // Small software depth buffer for clean crossings, cylindrical highlights
    // and subpixel coverage even on devices with no GPU canvas support.
    function stroke(x,y,z,X,Y,Z,r,power,blur){
      const dx=X-x,dy=Y-y,inv=1/(dx*dx+dy*dy+.00001);
      const R=r+.5+blur;
      const x0=Math.max(0,Math.ceil(Math.min(x,X)-R)),x1=Math.min(w-1,Math.floor(Math.max(x,X)+R));
      const y0=Math.max(0,Math.ceil(Math.min(y,Y)-R)),y1=Math.min(h-1,Math.floor(Math.max(y,Y)+R));
      const fall=1/(1+2*blur),focus=1/(1+blur*blur);
      const maxDepth=Math.max(z,Z)+r;
      for(let b=y0;b<=y1;b++)for(let a=x0;a<=x1;a++){
        const k=b*w+a;
        if(zbuf[k]>maxDepth)continue;
        const u=a-x,v=b-y,t=clamp((u*dx+v*dy)*inv);
        const xx=u-t*dx,yy=v-t*dy,ds=xx*xx+yy*yy;
        if(ds>=R*R)continue;
        const nz=Math.sqrt(Math.max(0,r*r-ds));
        const depth=z+t*(Z-z)+nz;
        if(depth<zbuf[k])continue;
        const d=Math.sqrt(ds);
        const key=.36+focus*(clamp((.54*nz-.72*yy-.46*xx)/r)-.36);
        const gloss=key*key*key*key;
        const lum=power*(.28+.76*key+.28*gloss);
        const coverage=clamp((R-d)*fall)*Math.min(1,2*r);
        const q=k*4;
        rgba[q]+=coverage*(13+252*lum-rgba[q]);
        rgba[q+1]+=coverage*(6+99*lum+71*gloss*power-rgba[q+1]);
        rgba[q+2]+=coverage*(3+28*lum+94*gloss*power-rgba[q+2]);
        if(coverage>.46 && blur<1.1)zbuf[k]=depth;
      }
    }
    return (bend,lag,ripple)=>{
      let X=spine[0].x,Y=spine[0].y,Z=spine[0].z;
      // Rotate each material segment, keeping its length fixed. The lag grows
      // towards the tip. Bending out of plane changes the light and the focus.
      for(let i=0;i<n;i++){
        const p=spine[i],s=p.s,g=smooth(.015,.335,s);
        const angle=g*(bend*(.95-.56*s)+lag*sin(6.1*s-.22)+ripple*sin(10*s-1.8));
        const lift=g*(.39*bend*sin(4*s)+lag*.83*cos(5*s)+.52*ripple);
        const dx=p.dx*cos(angle)-p.dy*sin(angle),dy=p.dx*sin(angle)+p.dy*cos(angle);
        X+=dx*cos(lift)-p.dz*sin(lift);
        Y+=dy; Z+=dx*sin(lift)+p.dz*cos(lift);
        const length=hypot(dx,dy)||1;
        p.cx=X-left;p.cy=Y;p.cz=Z;p.nx=-dy/length;p.ny=dx/length;
        p.light=(1.04-.40*smooth(.49,.71,s)-.44*smooth(.65,.92,s)-.16*smooth(.88,1,s))*(1+lift*.75-angle*.24);
        p.blur=5.5*smooth(10,145,-Z);
      }
      rgba.set(plate); zbuf.fill(-1000);
      for(const strand of strands){
        let x,y,z;
        const {start,end,data}=strand;
        const step=data[2]>1 ? 2 : 1;
        for(let i=start,k=0;i<=end;i+=step,k+=4*step){
          const p=spine[i],d=data[k],dz=data[k+1];
          const a=p.cx+p.nx*d,b=p.cy+p.ny*d,c=p.cz+dz;
          if(i>start && (data[k+2]>1 || (p.blur<1.1 && (dz>-.9 || Math.abs(d)>8.5)))){
            const lighting=clamp(.81+(-.052*d+.033*dz)/(1+p.blur*.4),.27,1.55);
            stroke(x,y,z,a,b,c,data[k+2],p.light*lighting*data[k+3],p.blur);
          }
          x=a;y=b;z=c;
        }
      }
      ctx.putImageData(frame,left,0);
    };
  }

  let draw,near=false,loaded=photo.complete && !!photo.naturalWidth;
  let raf=0,previous=0,lastY=0,target=0,pressure=0;
  const flex=[0,0,0],speed=[0,0,0];
  function pose(){
    const rect=figure.getBoundingClientRect();
    return .18*(clamp((innerHeight-rect.top)/(innerHeight+rect.height))-.5);
  }
  function enabled(){return near && loaded && !document.hidden && !motion.matches}
  function update(t){
    raf=0;
    if(!enabled())return;
    const elapsed=Math.min(.10,Math.max(.001,(t-previous)/1000));
    previous=t;
    // Two compliant sections and a lighter free tip follow the gust in turn.
    const steps=Math.ceil(elapsed*120),dt=elapsed/steps;
    for(let j=0;j<steps;j++){
      for(let i=0;i<3;i++){
        const w=10-i*1.35,rest=i?flex[i-1]:target+pressure;
        speed[i]+=(w*w*(rest-flex[i])-1.26*w*speed[i])*dt;
        flex[i]+=speed[i]*dt;
      }
      pressure*=Math.exp(-3.25*dt);
    }
    const still=Math.abs(pressure)<.00008 && flex.every((x,i)=>Math.abs(x-target)<.00012 && Math.abs(speed[i])<.0008);
    if(still){flex.fill(target);speed.fill(0);pressure=0;}
    draw(flex[1],(flex[0]-flex[2])*.85,(flex[1]-flex[2])*.58);
    if(!still)raf=requestAnimationFrame(update);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;
    canvas.hidden=true;
    if(!enabled())return;
    if(!draw){
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      draw=makeYarn(ctx);
    }
    lastY=scrollY;target=pose();pressure=0;
    flex.fill(target);speed.fill(0);
    draw(target,0,0);
    canvas.hidden=false;
  }
  function scroll(){
    if(!draw || !enabled())return;
    const shift=(scrollY-lastY)/Math.max(400,innerHeight);
    lastY=scrollY;
    target=pose();
    pressure=clamp(pressure+shift*2.75,-.30,.43);
    if(!raf){previous=performance.now();raf=requestAnimationFrame(update);}
  }
  photo.addEventListener('load',()=>{loaded=true;sync()},{once:true});
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  window.addEventListener('resize',scroll);
  window.addEventListener('scroll',scroll,{passive:true});
  new IntersectionObserver(([entry])=>{near=entry.isIntersecting;sync()},{rootMargin:'12% 0px'}).observe(figure);
})();
