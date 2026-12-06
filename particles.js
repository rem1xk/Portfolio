// An elastic dot field: each point retains its own home and spring velocity.
(() => {
 const host=document.querySelector('.atmosphere');if(!host)return;
 const canvas=document.createElement('canvas');canvas.id='particle-field';host.append(canvas);
 const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return;}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const fine=matchMedia('(hover: hover) and (pointer: fine)');
 let points=[],width=0,height=0,mx=-1000,my=-1000,active=false,raf=0,last=0;
 const radius=115,radius2=radius*radius;
 function paint(){
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle='rgba(211,205,225,.18)';ctx.beginPath();
  for(const p of points){ctx.moveTo(p.x+p.r,p.y);ctx.arc(p.x,p.y,p.r,0,Math.PI*2);}
  ctx.fill();
  // A gentle highlight reveals the deformation without adding a visible cursor ring.
  if(active){ctx.fillStyle='rgba(221,213,243,.24)';ctx.beginPath();
   for(const p of points){const d=(p.x-mx)**2+(p.y-my)**2;if(d<radius2){ctx.moveTo(p.x+p.r,p.y);ctx.arc(p.x,p.y,p.r,0,Math.PI*2);}}
   ctx.fill();
  }
 }
 function frame(now){
  raf=0;if(document.hidden||reduced.matches)return;
  if(last&&now-last<1000/30){raf=requestAnimationFrame(frame);return;}
  last=now;let energy=0;
  for(const p of points){
   let tx=p.hx,ty=p.hy;
   const dx=p.hx-mx,dy=p.hy-my,d2=dx*dx+dy*dy;
   if(active&&d2<radius2){
    const d=Math.sqrt(d2),falloff=1-d/radius;
    const force=46*falloff*falloff;
    const nx=d>.01?dx/d:1,ny=d>.01?dy/d:0;
    tx+=nx*force;ty+=ny*force;
   }
   p.vx=(p.vx+(tx-p.x)*.15)*.70;p.vy=(p.vy+(ty-p.y)*.15)*.70;
   p.x+=p.vx;p.y+=p.vy;
   energy+=Math.abs(p.vx)+Math.abs(p.vy)+Math.abs(tx-p.x)+Math.abs(ty-p.y);
  }
  paint();
  if(energy>.08)raf=requestAnimationFrame(frame);
 }
 function wake(){if(!raf&&!document.hidden&&!reduced.matches){last=0;raf=requestAnimationFrame(frame);}}
 function resize(){
  cancelAnimationFrame(raf);raf=0;width=innerWidth;height=innerHeight;
  const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  // Keep a bounded number of dots on very large displays.
  const step=Math.max(9,Math.sqrt(width*height/24000));points=[];
  for(let y=step/2;y<height;y+=step)for(let x=step/2;x<width;x+=step)points.push({hx:x,hy:y,x,y,vx:0,vy:0,r:1.05});
  active=false;paint();
 }
 window.addEventListener('pointermove',e=>{if(reduced.matches||!fine.matches||e.pointerType==='touch')return;mx=e.clientX;my=e.clientY;active=true;wake();},{passive:true});
 function release(){active=false;wake();}
 document.documentElement.addEventListener('pointerleave',release);window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;active=false;}else wake();});
 reduced.addEventListener('change',resize);fine.addEventListener('change',resize);
 let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,120)});
 resize();
})();
