(() => {
  'use strict';

  // The rest surface lives in viewport coordinates. Pointer events only
  // launch waves at fixed locations and never translate this canvas.
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {alpha: true});
  if (!ctx) return;
  canvas.className = 'attractor';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  // Where a height limit leaves gutters beside an image, leave those
  // gutters available to the surface instead of the gallery's zoom button.
  document.querySelectorAll('.gallery .row .media > img').forEach(img => {
    const w = Number(img.getAttribute('width')), h = Number(img.getAttribute('height'));
    if (w>0 && h>0) img.parentElement.style.setProperty('--photo-ratio', String(w/h));
  });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const highContrast = matchMedia('(forced-colors: active)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let w, h, scale, dx, gap, cols, frame = 0, lastMove = null;
  const rows = [], pulses = [];
  // Only affect the light on a passing wave. The resting colours are unchanged.
  const hoverIntensity = 0.23;
  const disabled = () => motion.matches || highContrast.matches || document.hidden ||
    document.documentElement.classList.contains('lock');

  // A damped crest with a smaller trough on either side. The lookup table
  // avoids evaluating trigonometric functions for every sample on every frame.
  const crest = Float32Array.from({length: 321}, (_,i) => {
    const u = i / 100;
    return Math.cos(2.68*u) * Math.exp(-u*u*.84);
  });
  const edgeLight = Float32Array.from(crest, (_,i) => Math.exp(-.8*(i/100)**2));
  const localLight = Float32Array.from({length:420}, (_,i) => .91*Math.exp(-i*i/23400));

  function ink(rgb, opacity) {
    const ramp = ctx.createLinearGradient(0, 0, w, 0);
    const middle = w < 740 ? .65 : .54;
    for (const [at, amount] of [[0,1],[.13,.94],[.34,middle],[.66,middle],[.87,.94],[1,1]]) {
      ramp.addColorStop(at, 'rgba('+rgb+','+(opacity*amount)+')');
    }
    return ramp;
  }

  function layout() {
    cancelAnimationFrame(frame);
    frame = 0;
    pulses.length = rows.length = 0;
    lastMove = null;
    w = Math.max(1, innerWidth);
    h = Math.max(1, innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5600000/(w*h)));
    canvas.width = Math.round(w*dpr);
    canvas.height = Math.round(h*dpr);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.lineJoin = 'round';
    scale = clamp(w/1510, .70, 1.32);
    gap = 13.5*scale;
    dx = 6.5*scale;
    cols = Math.ceil(w/dx)+3;
    const thread = ink('194,190,181', .138);
    const copper = ink('255,116,62', .215);
    for (let k=-8; k<=Math.ceil(h/gap)+8; k++) {
      const v = k*13.5;
      const y = new Float32Array(cols);
      for(let j=0; j<cols; j++){
        const u = (j-1)*6.5;
        const fold = 43*Math.sin(u/130 + .79*Math.sin(v/134) - .64)
                   + 31*Math.sin(u/264 - v/177 + 1.77)
                   + 15*Math.sin(u/82 + v/126 + 1.08);
        y[j] = (v + fold)*scale;
      }
      const accent = (k+2)%7 === 0;
      rows.push({y, delta:new Float32Array(cols), light:new Float32Array(cols),
        accent, color:accent?copper:thread});
    }
    draw();
  }

  function disturb(p, t) {
    const radius = t*p.travel;
    const strength = p.height * (1-t)**1.48 * Math.min(1,t*14);
    const waveEnd = radius + 3.2*p.span;
    const outside = Math.max(waveEnd,420*scale);
    const inside = Math.max(0, radius - 3.2*p.span);
    const fade = (1-t)**2 * Math.min(1,t*14) * p.power;
    const start = Math.max(0, Math.floor((p.x-outside)/dx)+1);
    const end = Math.min(cols, Math.ceil((p.x+outside)/dx)+2);
    const top = Math.max(0, Math.floor((p.y-outside)/gap));
    const bottom = Math.min(rows.length, Math.ceil((p.y+outside)/gap)+17);
    for(let k=top;k<bottom;k++){
      const {y,delta,light} = rows[k];
      for(let j=start;j<end;j++){
        const a = (j-1)*dx-p.x, b = y[j]-p.y;
        const d2 = a*a+b*b;
        if(d2>outside*outside)continue;
        const distance = Math.sqrt(d2);
        let glow = localLight[Math.floor(distance/scale)] || 0;
        if(distance>=inside && distance<=waveEnd){
          const index = Math.round(100*Math.abs(distance-radius)/p.span);
          delta[j] += strength*crest[index];
          glow += .64*edgeLight[index];
        }
        light[j] += glow*fade;
      }
    }
  }

  function draw(){
    ctx.clearRect(0,0,w,h);
    const limit = 34*scale;
    for(const row of rows){
      const {y,delta,light,accent,color} = row;
      let start=cols,end=-1;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = (accent?1.12:.88)*Math.max(.9,Math.sqrt(scale));
      for(let j=0;j<cols;j++){
        const d = delta[j];
        const lift = d ? d / Math.sqrt(1+(d/limit)**2) : 0;
        ctx.lineTo((j-1)*dx,y[j]+lift);
        if(light[j]>.006){ if(start===cols)start=j; end=j }
      }
      ctx.stroke();
      if(end>=0){
        // Sample only the affected span. Multiple waves share one capped highlight.
        const ramp=ctx.createLinearGradient(-dx,0,(cols-2)*dx,0);
        const from=Math.max(0,start-1),to=Math.min(cols-1,end+1);
        for(let j=from;j<=to;j++){
          const alpha=hoverIntensity*(1-Math.exp(-1.30*light[j]));
          ramp.addColorStop(j/(cols-1),'rgba(255,128,56,'+alpha.toFixed(4)+')');
        }
        ctx.strokeStyle=ramp;
        ctx.lineWidth+=.18;
        ctx.stroke();
        ctx.globalAlpha=.14;
        ctx.lineWidth*=3.5;
        ctx.stroke();
        ctx.globalAlpha=1;
      }
      delta.fill(0);
      light.fill(0);
    }
  }

  function animate(now){
    frame = 0;
    if (disabled()) return settle();
    for(let i=pulses.length-1; i>=0; i--){
      const p = pulses[i], t = Math.max(0, (now-p.time)/p.duration);
      if(t>=1) pulses.splice(i,1);
      else disturb(p,t);
    }
    draw();
    if(pulses.length) frame=requestAnimationFrame(animate);
  }

  function settle(){
    cancelAnimationFrame(frame);
    frame = 0;
    lastMove = null;
    if(pulses.length){
      pulses.length=0;
      draw();
    }
  }

  function drop(e, pressed){
    if(disabled() || e.target.closest?.('header, dialog, input, .reveal'))return;
    const time=performance.now(), x=e.clientX, y=e.clientY;
    if(!pressed && lastMove){
      const distance=Math.hypot(x-lastMove.x,y-lastMove.y);
      if(distance<44*scale || time-lastMove.time<48)return;
    }
    lastMove={x,y,time};
    pulses.push({
      x,y,time, power:pressed?1.56:.79, duration:pressed?1610:1030,
      travel:(pressed?335:185)*scale, span:(pressed?55:44)*scale,
      height:(pressed?37:14)*scale
    });
    if(pulses.length>26)pulses.shift();
    if(!frame)frame=requestAnimationFrame(animate);
  }
  document.addEventListener('pointermove',e=>{
    if(e.isPrimary && e.pointerType!=='touch') drop(e,false);
  },{passive:true});
  document.addEventListener('pointerdown',e=>{
    if(e.isPrimary && e.button===0)drop(e,true);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{lastMove=null},{passive:true});
  window.addEventListener('resize',layout,{passive:true});
  window.addEventListener('blur',settle);
  window.addEventListener('pagehide',settle);
  document.addEventListener('visibilitychange',settle);
  motion.addEventListener('change',settle);
  highContrast.addEventListener('change',settle);
  layout();
})();
