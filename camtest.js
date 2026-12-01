// Pantalla de test de cámara compartida por los dos juegos.
// Mide distancia, encuadre, espacio para saltar/agacharse/dar pasos, separación entre jugadores,
// luz y fps, y muestra medidores en vivo.
const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];

export function evalTracker(t,i,T,N,mode){
  const tips=[],add=(ok,txt)=>tips.push({ok,txt});
  if(!t.present){add(false,'No te detecto: colócate frente a la cámara y que se vean tus hombros');return tips}
  const f=t.swFrac,dist=0.40/(f*1.15);                       // distancia aprox. (hombros ≈ 40 cm, FOV ≈ 60°)
  if(f>0.26)add(false,`Muy cerca (~${dist.toFixed(1)} m): aléjate`);
  else if(f<0.07)add(false,`Muy lejos (~${dist.toFixed(1)} m): acércate`);
  else add(true,`Distancia buena (~${dist.toFixed(1)} m)`);
  const up=t.shY-0.6*t.swH>0.04,down=t.shY+1.3*t.swH<0.95;
  if(!up)add(false,'Poco espacio arriba para saltar: aléjate o baja la cámara');
  else if(!down)add(false,'Poco espacio abajo para agacharte: aléjate o sube la cámara');
  else add(true,'Espacio para saltar y agacharte');
  if(mode==='step'){
    if(t.mx<0.18||t.mx>0.82)add(false,'Muy a un lado: no te quedará espacio para dar pasos');
    else add(true,'Espacio para dar pasos laterales');
  }else if(mode==='armsrun'){
    if(!t.armsVis)add(false,'No veo tus brazos: aléjate un poco o sepárate del cuerpo');
    else add(true,'Brazos visibles: dcho. arriba = saltar, izq. arriba = agacharse');
  }else if(mode==='arms'){
    if(!t.armsVis)add(false,'No veo tus brazos: aléjate un poco o sepárate del cuerpo');
    else add(true,'Brazos visibles: dcho. arriba = avanzar, izq. arriba = retroceder');
  }else if(mode==='lean'){
    if(!t.hips)add(false,'No veo tus caderas: aléjate un poco (hace falta el torso)');
    else add(true,'Torso completo visible');
  }
  if(N>1){
    let min=9;T.forEach((o,j)=>{if(j!==i&&o.present)min=Math.min(min,Math.abs(o.mx-t.mx))});
    if(min<9){if(min<0.22)add(false,'Muy juntos: sepárense un poco más');else add(true,'Buena separación entre jugadores')}
  }
  return tips;
}

function wrap(ctx,text,maxW){
  const words=text.split(' '),lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w}else cur=t}
  if(cur)lines.push(cur);return lines;
}
function panel(ctx,x,y,w,h){ctx.fillStyle='#0a0d1acc';ctx.beginPath();ctx.roundRect(x,y,w,h,12);ctx.fill();ctx.strokeStyle='#ffffff22';ctx.lineWidth=1;ctx.stroke()}

export function drawCamTest(ctx,S){
  const {W,H,T,N,COLORS,NAMES,mode,bright,fps}=S;
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#141a33');bg.addColorStop(1,'#0b0e1c');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.textAlign='left';ctx.font='800 22px system-ui';ctx.fillStyle='#fff';ctx.fillText('TEST DE CÁMARA',24,36);
  ctx.font='500 13px system-ui';ctx.fillStyle='#9aa4b2';ctx.fillText('Ponte donde vas a jugar. Ajusta distancia y espacio hasta que todo salga en verde.',24,56);

  // ---- imagen ----
  const ax=24,ay=68,aw=596,ah=372;
  const iw=S.imgW,ih=S.imgH,sc=Math.min(aw/iw,ah/ih),dw=iw*sc,dh=ih*sc,dx=ax+(aw-dw)/2,dy=ay+(ah-dh)/2;
  ctx.save();ctx.beginPath();ctx.roundRect(ax,ay,aw,ah,12);ctx.clip();
  ctx.fillStyle='#05070d';ctx.fillRect(ax,ay,aw,ah);
  if(S.hasImg){ctx.save();ctx.translate(dx+dw,dy);ctx.scale(-1,1);ctx.drawImage(S.grab,0,0,dw,dh);ctx.restore()}
  else{ctx.fillStyle='#1b2140';ctx.fillRect(dx,dy,dw,dh);ctx.fillStyle='#6b7390';ctx.font='600 14px system-ui';ctx.textAlign='center';ctx.fillText('(sin imagen — modo simulación)',dx+dw/2,dy+dh/2);ctx.textAlign='left'}
  const fx=u=>dx+u*dw,fyp=v=>dy+v/ih*dh,fyn=v=>dy+v*dh;
  ctx.setLineDash([6,6]);ctx.strokeStyle='#ffffff55';ctx.lineWidth=1.5;ctx.strokeRect(dx+dw*0.05,dy+dh*0.05,dw*0.9,dh*0.9);ctx.setLineDash([]);
  ctx.fillStyle='#ffffff66';ctx.font='11px system-ui';ctx.fillText('zona segura',dx+dw*0.05+6,dy+dh*0.05+14);
  // zonas de movimiento (pasos laterales)
  if(mode==='step')T.forEach((t,i)=>{
    if(t.cx==null||t.base==null)return;
    ctx.fillStyle=COLORS[i]+'1c';ctx.fillRect(fx(t.cx-0.12),dy,dw*0.24,dh);
    ctx.fillStyle=COLORS[i]+'30';ctx.fillRect(fx(t.cx-0.04),dy,dw*0.08,dh);
    ctx.strokeStyle=COLORS[i]+'aa';ctx.lineWidth=1;ctx.strokeRect(fx(t.cx-0.12),dy,dw*0.24,dh);
  });
  // esqueletos
  ctx.lineWidth=3;ctx.lineCap='round';
  for(const c of S.cand){
    const col=c.tr>=0?COLORS[c.tr]:'#888';ctx.strokeStyle=col;
    for(const [a,b] of BONES){const p=c.lm[a],q=c.lm[b];if(p.visibility<0.4||q.visibility<0.4)continue;
      ctx.beginPath();ctx.moveTo(fx(1-p.x),fyn(p.y));ctx.lineTo(fx(1-q.x),fyn(q.y));ctx.stroke()}
    if(c.tr>=0){const sx=fx(c.mx),sy=fyp(c.midY);ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(sx-14,sy-46,28,16,6);ctx.fill();
      ctx.fillStyle='#10131f';ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillText(NAMES[c.tr],sx,sy-34);ctx.textAlign='left'}
  }
  // umbrales de salto / agacharse
  T.forEach((t,i)=>{
    if(!t.present||t.base==null)return;
    const x0=fx(t.x)-50,seg=(y,col)=>{ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,fyp(y));ctx.lineTo(x0+100,fyp(y));ctx.stroke()};
    seg(t.base,'#ffffffcc');seg(t.base-S.jT*t.sw,'#3fb950');seg(t.base+S.dT*t.sw,'#58a6ff');
  });
  ctx.restore();

  // ---- tarjetas por jugador ----
  const cx0=640,cw=296,gap=8,ch=(372-(N-1)*gap)/N;
  let allOk=N>0;
  T.forEach((t,i)=>{
    const y=ay+i*(ch+gap);panel(ctx,cx0,y,cw,ch);
    ctx.fillStyle=COLORS[i];ctx.beginPath();ctx.roundRect(cx0,y,7,ch,[12,0,0,12]);ctx.fill();
    const tips=evalTracker(t,i,T,N,mode),ok=tips.every(k=>k.ok);if(!ok)allOk=false;
    ctx.textAlign='left';ctx.font='800 16px system-ui';ctx.fillStyle=COLORS[i];ctx.fillText(NAMES[i],cx0+18,y+24);
    ctx.textAlign='right';ctx.font='700 13px system-ui';ctx.fillStyle=ok?'#69db7c':t.present?'#ffd43b':'#ff8787';
    ctx.fillText(ok?'✔ LISTO':t.present?'⚠ AJUSTAR':'✖ NO DETECTADO',cx0+cw-12,y+24);
    // consejos
    ctx.textAlign='left';ctx.font='12px system-ui';
    const full=ch>200;
    let list=full?tips:tips.filter(k=>!k.ok);
    if(!list.length)list=[{ok:true,txt:'Todo en orden'}];
    const room=Math.floor((ch-24-46)/15);let used=0;
    for(const k of list){
      const lines=wrap(ctx,k.txt,cw-52);
      for(let li=0;li<lines.length&&used<room;li++,used++){
        ctx.fillStyle=k.ok?'#69db7c':'#ffd43b';if(li===0)ctx.fillText(k.ok?'✔':'⚠',cx0+16,y+44+used*15);
        ctx.fillStyle='#d6dbe6';ctx.fillText(lines[li],cx0+34,y+44+used*15);
      }
    }
    // medidores en vivo
    const my=y+ch-22;
    ctx.fillStyle='#ffffff18';ctx.beginPath();ctx.roundRect(cx0+16,my,120,12,6);ctx.fill();
    ctx.fillStyle='#ffffff40';ctx.fillRect(cx0+16+59,my,2,12);
    const ax_=t.axis||0;ctx.fillStyle=COLORS[i];
    if(mode==='none'||mode==='armsrun'){ctx.fillStyle='#ffffff30'}
    else if(ax_>=0)ctx.fillRect(cx0+16+60,my+1,60*Math.min(1,ax_),10);else ctx.fillRect(cx0+16+60+60*Math.max(-1,ax_),my+1,-60*Math.max(-1,ax_),10);
    ctx.fillStyle='#9aa4b2';ctx.font='10px system-ui';ctx.fillText(mode==='none'||mode==='armsrun'?'':'◀ mover ▶',cx0+16,my-3);
    const lamp=(x,txt,on,col)=>{ctx.fillStyle=on?col:'#ffffff14';ctx.beginPath();ctx.roundRect(x,my-2,66,16,8);ctx.fill();
      ctx.fillStyle=on?'#10131f':'#8b93a7';ctx.font='700 10px system-ui';ctx.textAlign='center';ctx.fillText(txt,x+33,my+10);ctx.textAlign='left'};
    lamp(cx0+148,'SALTO',(t.flash||0)>0,'#3fb950');lamp(cx0+220,'AGACHE',!!t.duck&&t.present,'#58a6ff');
  });

  // ---- pie ----
  const lightOk=bright>=55&&bright<=215,fpsOk=fps>=15||S.sim;
  const ready=allOk&&T.length===N&&T.every(t=>t.present)&&lightOk;
  ctx.textAlign='left';ctx.font='600 13px system-ui';
  ctx.fillStyle=lightOk?'#69db7c':'#ffd43b';
  ctx.fillText(`${lightOk?'✔':'⚠'} Luz: ${bright<55?'poca — enciende más luz':bright>215?'excesiva o contraluz':'buena'} (${Math.round(bright)})`,24,466);
  ctx.fillStyle=fpsOk?'#69db7c':'#ffd43b';
  ctx.fillText(`${fpsOk?'✔':'⚠'} Detección: ${Math.round(fps)} fps${fpsOk?'':' — baja; cierra otras pestañas'}`,24,486);
  ctx.textAlign='right';ctx.font='800 20px system-ui';ctx.fillStyle=ready?'#69db7c':'#ffd43b';
  ctx.fillText(ready?'✔ Todo listo — pulsa Jugar':'Ajusta lo marcado en amarillo',W-24,478);
  ctx.textAlign='left';
  return ready;
}
