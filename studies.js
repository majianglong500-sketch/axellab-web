/* AXEL LAB / browser studies. All geometry is generated locally in SVG units. */
(() => {
"use strict";
const {sin,cos,hypot,PI,round,max,min}=Math, T=2*PI, orange="#ff5b2b", bg="#0a0a0a";
const f=x=>round(x*10)/10, pt=p=>f(p[0])+","+f(p[1]), clamp=(x,l,h)=>min(h,max(l,x));
const path=(d,color="#fff",w=1,fill="none")=>'<path d="'+d+'" fill="'+fill+'" stroke="'+color+'" stroke-width="'+w+'"/>';
const poly=(a,c,w,fill)=>path('M'+a.map(pt).join('L')+'Z',c,w,fill);
const line=(a,c,w)=>path('M'+a.map(pt).join('L'),c,w);
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/(n-1)));
const grey=v=>{let c=clamp(round(v),0,255).toString(16).padStart(2,'0');return '#'+c+c+c};
function perforate([density,wavelength,phase]){
  const s=808/(density-1),rows=1+Math.floor(456/s),k=T/wavelength;
  let d='',ref='';
  for(let j=0;j<rows;j++)for(let i=0;i<density;i++){
    let x=(i-(density-1)/2)*s,y=(j-(rows-1)/2)*s;
    const u=x+42*sin(y/86+phase*.01745)+16*cos(x/140),v=y+52*sin(x/122);
    const a=cos(k*hypot(u+139,v+36)),b=cos(k*hypot(u-139,v-36)+phase*PI/180);
    const r=max(.36,f(s*(.065+.394*Math.pow((a+b+2)/4,1.13))));
    let circle='M'+f(x+480-r)+','+f(300+y)+'a'+r+','+r+' 0 1 0 '+f(2*r)+',0a'+r+','+r+' 0 1 0 -'+f(2*r)+',0Z';
    if(a+b>1.7)ref+=circle;else d+=circle;
  }
  return path(d,"none",0,"#efefed")+path(ref,"none",0,orange);
}
function engrave([count,depth,phase]){
  const a=phase*PI/180;
  return seq(count,(j,t)=>{
    const pts=seq(201,(i,u)=>{
      const x=78+804*u+19*sin(3.5*t+a);
      const wave=sin(T*(1.68*u+1.05*t)+a+1.8*sin(5*u-4*t))+.4*sin(14*u-8*t+cos(a));
      const y=100+400*t+depth*(.17+.83*sin(t*PI))*(.74*wave+.42*cos(7*u+6*t+a));
      return [x,y];
    });
    let hot=j===round(count*.54);
    return path('M'+pts.map(pt).join('L')+'V590H50Z',"none",0,bg)+line(pts,hot?orange:grey(225+26*cos(t*10+a)),hot?3:1.32);
  }).join("");
}
function fold([n,depth,phase]){
  const m=round(n*.7),a=phase*PI/180;
  const rows=seq(m+1,(j,v)=>seq(n+1,(i,u)=>{
    const x=(u-.5)*583,y=(v-.5)*422;
    const z=(.74*sin(7*u+1.8*v+a)*cos(5*v-1.1*u)+.3*sin(8*v+2*u+a)+.13*((i+j)%2))*depth;
    return [480+x*.91-y*.68,300+x*.24+y*.47-z,x,y,z];
  }));
  const ys=rows.flat().map(v=>v[1]);
  const lo=min(...ys),hi=max(...ys),fit=min(1,490/(hi-lo));
  const lift=clamp(0,55-lo*fit,545-hi*fit);
  for(const row of rows)for(const v of row) {
    v[1]=v[1]*fit+lift;
    v[0]=480+(v[0]-480)*fit;
  }
  let out="";
  function face(p,q,r,mark){
    const [u,v,w]=[2,3,4].map(i=>q[i]-p[i]),[x,y,z]=[2,3,4].map(i=>r[i]-p[i]);
    let nx=v*z-y*w,ny=w*x-z*u,nz=u*y-v*x;
    const l=(nx*.49-ny*.58+nz*.65)/hypot(nx,ny,nz);
    const shade=42+200*max(0,l)**1.48;
    return poly([p,q,r],mark?"#fb7146":"#171717",.86,mark?orange:grey(shade));
  }
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const p=rows[j][i],q=rows[j][i+1],r=rows[j+1][i+1],s=rows[j+1][i];
    let active=i===round(n*.32)&&j>m*.24&&j<m*.72;
    out+=(i+j)%2?face(p,q,s,false)+face(q,r,s,active):face(p,q,r,active)+face(p,r,s,false);
  }
  return out;
}
function arches([count,rise,bend]){
  return seq(count,(i,t)=>{
    const x=216+516*t, y=482-116*t, k=1-t*.36;
    const r=(139+21*cos(2*T*t))*k, h=rise*k*(.92+.18*cos(T*t+.75)), lean=bend*sin(t*T-.3);
    function loop(z){
      return seq(45,(j,s)=>{
        const a=s*PI, dx=(r-z)*cos(a)+lean*sin(a);
        return [x+dx,y-(h-z)*sin(a)+dx*.23];
      });
    }
    let edge=loop(0),inside=loop(13),shape=edge.concat(inside.reverse());
    const hot=i===round(count*.36);
    return poly(shape.map(([x,y])=>[x+5,y-2]),"#111",.8,hot?"#89341e":"#484848")+poly(shape,"#171717",1,hot?orange:grey(235-114*t));
  }).reverse().join("");
}
function unfold([n,amplitude,opening]){
  // The guide curve is sampled in the x,z plane. Its cumulative chord length
  // defines the flat pattern of this extruded, developable surface.
  const t=opening*.01;
  let s=0;
  const profile=seq(321,(i,u)=>[535*u,amplitude*(.69*sin(T*u*1.8)+.34*cos(T*u*2.6))]);
  const lengths=profile.map(([x,z],i)=>{
    if(i)s+=hypot(x-profile[i-1][0],z-profile[i-1][1]);return s;
  });
  const scale=min(1,740/(s+4*n)),w=320/n;
  const draw=(i,j,side)=>{
    const [x,z]=profile[j];
    const dx=(x-267.5)*.93-(i+side-n/2)*w*.73,dy=(x-267.5)*.21+(i+side-n/2)*w*.55-z*1.15;
    const fx=(lengths[j]-s*.5)*scale,fy=((i+side-n/2)*w+(i-n/2+.5)*4)*scale;
    return [480+dx*(1-t)+fx*t,300+dy*(1-t)+fy*t];
  };
  return seq(n,(i)=>{
    let hot=i===round(n*.36),edge=seq(321,j=>draw(i,j,0)),far=seq(321,j=>draw(i,j,1));
    const stripe=seq(32,j=>[edge[j*10],far[j*10]]);
    return poly(edge.concat(far.slice().reverse()),hot?orange:"#e5e5e5",1.4,hot?orange:bg)+
      path(stripe.map(([p,q])=>'M'+pt(p)+'L'+pt(q)).join(""),hot?"#7b2a13":"#606060",.75);
  }).join("");
}
const style=`
.axstudies{--as-line:#373737;--as-hot:#ff5b2b;--as-mono:'Plex',monospace;display:block;min-width:0;background:#0a0a0a;color:#fff;font-family:inherit;container-type:inline-size;color-scheme:dark;text-align:left;letter-spacing:0}
.axstudies *{box-sizing:border-box}
.axstudies .as-shell{border:1px solid var(--as-line);display:grid;grid-template-columns:minmax(0,1fr) clamp(292px,28%,390px)}
.axstudies .as-stage{min-width:0;display:flex;flex-direction:column;justify-content:space-between}
.axstudies .as-stamp,.axstudies .as-tools{display:flex;align-items:center;justify-content:space-between;font:11px/1.4 var(--as-mono);letter-spacing:.065em;color:#aaa}
.axstudies .as-stamp{padding:18px 22px 0;gap:10px}
.axstudies .as-stamp span:first-child{color:var(--as-hot)}
.axstudies .as-plot{width:100%;display:flex;align-items:center;justify-content:center;cursor:ew-resize;touch-action:pan-y;user-select:none;outline-offset:-3px}
.axstudies .as-plot svg{width:100%;height:auto;display:block;max-height:680px;pointer-events:none}
.axstudies .as-tools{gap:8px;padding:0 22px 10px;flex-wrap:wrap;letter-spacing:0}
.axstudies .as-tools>span{font-size:12px;line-height:1.5}
.axstudies button{background:none;border:0;border-radius:0;box-shadow:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;margin:0;padding:0;letter-spacing:0;text-transform:none;color:inherit;font:inherit;min-width:0;min-height:0;text-align:left}
.axstudies button:hover,.axstudies button:focus-visible{color:var(--as-hot)}
.axstudies button:focus-visible,.axstudies input:focus-visible,.axstudies .as-plot:focus-visible{outline:1px solid var(--as-hot);outline-offset:-1px}
.axstudies .as-tools button{font:12px/1.3 var(--as-mono);min-height:42px}
.axstudies .as-tools button:first-of-type{margin-left:auto;margin-right:14px}
.axstudies .as-side{border-left:1px solid var(--as-line);display:flex;flex-direction:column;justify-content:space-between}
.axstudies .as-mode{width:100%;border-bottom:1px solid var(--as-line);font-size:15px;line-height:1.35;padding:14px 21px;gap:18px;justify-content:flex-start;color:#bbb}
.axstudies .as-mode span{font:11px/1.2 var(--as-mono);color:#858585}
.axstudies .as-mode[aria-pressed=true],.axstudies .as-mode[aria-pressed=true] span{color:var(--as-hot)}
.axstudies .as-mode[aria-pressed=true]:after{content:'';width:6px;height:6px;background:currentColor;margin-left:auto}
.axstudies .as-desc{font-size:13px;color:#bdbdbd;line-height:1.78;padding:22px 21px 10px;margin:0;min-height:108px}
.axstudies .as-vars{margin-top:auto;padding:12px 21px 13px}
.axstudies .as-vars label{display:block;color:#eee;font-size:13px;font-weight:400;line-height:1.5;padding:0 0 8px}
.axstudies .as-vars label>span{display:flex;justify-content:space-between;align-items:center}
.axstudies .as-vars output{font:13px/1.5 var(--as-mono);color:var(--as-hot)}
.axstudies input[type=range]{display:block;cursor:pointer;appearance:none;-webkit-appearance:none;box-shadow:none;border:0;border-radius:0;margin:0;padding:0;width:100%;height:30px;background:linear-gradient(to right,#d9d9d9 var(--as-v),#4e4e4e var(--as-v)) center / 100% 1px no-repeat}
.axstudies input[type=range]::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:10px;height:15px;border:0;border-radius:0;background:var(--as-hot)}
.axstudies input[type=range]::-moz-range-thumb{width:10px;height:15px;border:0;border-radius:0;background:var(--as-hot)}
@container (max-width: 830px){
.axstudies .as-shell{grid-template-columns:1fr}
.axstudies .as-side{border:0;border-top:1px solid var(--as-line)}
.axstudies .as-menu{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--as-line)}
.axstudies .as-mode{flex:1 0 auto;width:auto;justify-content:center;padding:13px 10px;gap:7px;font-size:13px;border-bottom:0}
.axstudies .as-mode[aria-pressed=true]:after{display:none}
.axstudies .as-mode span{font-size:10px}
.axstudies .as-desc{min-height:0;padding:16px 16px 9px}
.axstudies .as-vars{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;padding:9px 16px}
.axstudies .as-stamp{padding:13px 14px 0;font-size:10px}
.axstudies .as-tools{padding:0 14px 3px;font-size:10px}
}
@container (max-width: 540px){
.axstudies .as-mode{flex:1 0 33.3%;padding:11px 2px;gap:4px;font-size:12px}
.axstudies .as-vars{display:block;padding:7px 16px}
.axstudies .as-vars label{padding-bottom:4px}
.axstudies .as-tools button:first-of-type{margin-right:6px}
.axstudies .as-tools button{font-size:11px}
}
`;
window.mountStudies=function mountStudies(el,isEnglish=false){
  if(!el)return;
  const L=(zh,en)=>isEnglish?en:zh;
  const nCols=L("横向孔数","Columns"), nLines=L("刻线数量","Line count"), phi=[L("相位","Phase"),0,360,80,"°"], z=L("起伏高度","Relief"),span=L("调节","Adjust");
  const studies=[
    ["INTERFERENCE",L("干扰孔阵","Interference"),perforate,
      L("将两组波纹叠加，把亮度映射为圆孔半径。橙色标出波峰相遇的位置，改变相位可观察孔径的迁移。","Two waves combine to set each hole’s radius. Orange marks coincident peaks. Shift the phase to move them through the grid."),
      [[nCols,32,108,78],[L("波长","Wavelength"),50,260,143],phi]],
    ["ENGRAVING",L("波纹刻线","Wave cuts"),engrave,
      L("等距刻线随波形偏移。线条在波谷变密、在波峰舒展，橙色单线显示一条完整的雕刻路径。","Parallel cuts follow a wave field. Lines bunch and open out as the relief changes. A single cutting path appears in orange."),
      [[nLines,18,112,68],[L("振幅","Amplitude"),0,108,79],[phi[0],0,360,29,"°"]]],
    ["FACETS",L("三角折面","Facets"),fold,
      L("将起伏曲面分成三角单元，交替改变对角线方向。每块面的明暗由朝向决定，调低分格数可看清折边。","Alternating diagonals divide the surface into triangles. Each face takes its tone from its orientation. Fewer divisions reveal the folds."),
      [[L("横向分格","Divisions"),5,42,23],[z,0,147,119],[phi[0],0,360,8,"°"]]],
    ["ARCHES",L("拱廊序列","Arch sequence"),arches,
      L("沿一条轴线排列拱肋，逐段改变拱顶横向偏移。数量决定疏密，拱高和偏移共同改变廊道的轮廓。","Repeated ribs form a passage. Vary their rise and lateral offset to trace a different silhouette along the axis."),
      [[L("拱肋数量","Ribs"),4,64,31],[L("拱高","Rise"),100,373,318],[L("横向偏移","Offset"),-130,130,80]]],
    ["DEVELOPMENT",L("曲面展平","Unfolding"),unfold,
      L("把波形挤出面切成等宽条带，沿截面累计弦长，得到展开尺寸。展平至 100% 时，短线间距反映各段的实际长度。","Parallel strips share a corrugated profile. At 100%, the flat pattern uses cumulative chord lengths, with tick spacing showing each segment’s length."),
      [[L("条带数量","Strips"),4,22,12],[L("波幅","Amplitude"),4,108,76],[L("展平程度","Unfold"),0,100,12,"%"]]]
  ];
  if(!document.getElementById("ax-studies-css")){
    const css=document.createElement("style");
    css.id="ax-studies-css";css.textContent=style;document.head.append(css);
  }
  const root=document.createElement("div");root.className="axstudies";root.lang=isEnglish?"en":"zh-CN";
  root.innerHTML=`<div class="as-shell">
    <div class="as-stage">
      <div class="as-stamp"><span></span><span>SVG &nbsp; / &nbsp; 960 × 600</span></div>
      <div class="as-plot" role="slider" tabindex="0"></div>
      <div class="as-tools"><span>${L('↔ 横向拖动画面','↔ Drag horizontally')}</span>
        <button type="button" class="as-reset">${L('重置','Reset')}</button>
        <button type="button" class="as-export">${L('导出 SVG','Save SVG')} ↓</button>
      </div>
    </div>
    <div class="as-side">
      <div class="as-menu" role="group" aria-label="${L("选择实验","Select study")}">${studies.map((s,i)=>'<button type="button" class="as-mode"><span>0'+(i+1)+'</span>'+s[1]+'</button>').join("")}</div>
      <p class="as-desc" aria-live="polite"></p>
      <div class="as-vars"></div>
    </div>
  </div>`;
  el.replaceChildren(root);
  const $=q=>root.querySelector(q), stage=$(".as-plot"), menu=[...root.querySelectorAll(".as-mode")];
  let m=0, frame=0,drag=null,svg="",ranges=[];
  const states=studies.map(s=>s[4].map(p=>p[3]));
  const marks=path([[30,30],[930,30],[30,570],[930,570]].map(([x,y])=>'M'+(x-8)+' '+y+'h16M'+x+' '+(y-8)+'v16').join(""),"#777",1.2);
  const ticks=path(seq(41,(i,t)=>'M'+f(80+t*800)+' 15v'+(i%5===0?10:4)+'M'+f(80+t*800)+' 585v-'+(i%5===0?10:4)).join(""),"#515151",1);
  function draw(){
    if(frame)cancelAnimationFrame(frame);frame=0;
    const s=studies[m],v=states[m];
    svg=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600" aria-hidden="true"><title>AXEL LAB / ${s[0]} / ${v.join(", ")}</title><rect width="960" height="600" fill="#0a0a0a"/>${marks+ticks+s[2](v)}</svg>`;
    stage.innerHTML=svg;
  }
  function update(i,value){
    const p=studies[m][4][i],input=ranges[i],v=clamp(round(value),p[1],p[2]);
    states[m][i]=v; input.value=v;
    input.style.setProperty("--as-v",100*(v-p[1])/(p[2]-p[1])+"%");
    input.closest("label").querySelector("output").textContent=v+(p[4]||"");
    if(i===2){stage.setAttribute("aria-valuenow",v);stage.setAttribute("aria-valuetext",v+(p[4]||""));}
    if(!frame) frame=requestAnimationFrame(draw);
  }
  function select(i){
    m=i;drag=null;
    const s=studies[i],p=s[4][2];
    menu.forEach((b,j)=>b.setAttribute("aria-pressed",i===j?"true":"false"));
    $(".as-stamp span").textContent="0"+(i+1)+"  /  "+s[0];
    $(".as-desc").textContent=s[3];
    stage.setAttribute("aria-label",s[1]+" · "+span+" "+p[0]);
    stage.setAttribute("aria-valuemin",p[1]);stage.setAttribute("aria-valuemax",p[2]);
    $(".as-vars").innerHTML=s[4].map(a=>`<label><span>${a[0]}<output></output></span><input type="range" aria-label="${a[0]}" min="${a[1]}" max="${a[2]}" step="1" /></label>`).join("");
    ranges=[...root.querySelectorAll("input")];
    ranges.forEach((r,j)=>{r.oninput=()=>update(j,Number(r.value));update(j,states[m][j]);});draw();
  }
  menu.forEach((b,i)=>b.onclick=()=>select(i));
  $(".as-reset").onclick=()=>studies[m][4].forEach((a,i)=>update(i,a[3]));
  $(".as-export").onclick=()=>{
    draw();
    const link=document.createElement("a"),url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
    link.download="AXEL-LAB-"+studies[m][0]+"-"+states[m].join("_")+".svg";
    link.href=url;root.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  stage.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag=[e.clientX,states[m][2],e.pointerId];stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if(!drag||drag[2]!==e.pointerId)return;
    const p=studies[m][4][2];update(2,drag[1]+(e.clientX-drag[0])*(p[2]-p[1])/max(1,stage.clientWidth*.65));
  };
  stage.onlostpointercapture=stage.onpointercancel=()=>{drag=null;};
  stage.onkeydown=e=>{
    const d=e.shiftKey?10:1,v=states[m][2],p=studies[m][4][2];
    const value=({ArrowRight:v+d,ArrowLeft:v-d,ArrowUp:v+d,ArrowDown:v-d,Home:p[1],End:p[2]})[e.key];
    if(typeof value==="number"){e.preventDefault();update(2,value);}
  };
  const initial=Number(el.dataset.study);
  select(Number.isInteger(initial)&&studies[initial]?initial:0);
};
})();
