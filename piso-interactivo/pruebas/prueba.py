# Prueba de punta a punta con cámara simulada (perspectiva, ruido, retardo y piernas).
# Uso: python prueba.py <n_tema 0-5> <color baldosa r,g,b> [juegos]   Ej: python prueba.py 1 240,207,160
#   juegos (opcional, separados por coma): luz,lava,luche,memoria,duelo,conquista,sumas. Por defecto, todos.
#   Ej: python prueba.py 4 212,236,255 memoria,sumas
# El color es el de la baldosa «en reposo» del tema (campo idle de THEMES) en RGB.
# Requiere: pip install playwright && playwright install chromium
# Si Chromium está en otra ruta: variable de entorno PISO_CHROME=/ruta/al/chrome (se lanza con --no-sandbox).
import asyncio,sys,os,pathlib
R=pathlib.Path(__file__).resolve().parent.parent
JUEGOS=(sys.argv[3] if len(sys.argv)>3 else 'luz,lava,luche,memoria,duelo,conquista,sumas').split(',')
URL=(R/'piso-interactivo.html').as_uri();D=str(R/'pruebas'/'capturas')+'/'+sys.argv[1]+'_'
pathlib.Path(D).parent.mkdir(exist_ok=True)
from playwright.async_api import async_playwright
INIT=r'''
window.sim={feet:[],lat:180};
navigator.mediaDevices.getUserMedia=async()=>{
 const c=document.createElement('canvas');c.width=640;c.height=360;const x=c.getContext('2d');
 const S=document.createElement('canvas');S.width=320;S.height=180;const sx=S.getContext('2d');
 const T={tl:170,tr:490,ty:70,bl:60,br:590,by:320};
 const q=[];const k=(T.br-T.bl)/(T.tr-T.tl);
 sim.map=(u,v)=>{ // perspective: depth weight
   const w=1/( (1-v)*k+v ); const t=v*w; const X0=T.tl+(T.bl-T.tl)*t,X1=T.tr+(T.br-T.tr)*t;return [X0+(X1-X0)*u,T.ty+(T.by-T.ty)*t,(X1-X0)]};
 setInterval(async()=>{
  const st=document.getElementById('stage');const b=await createImageBitmap(st,{resizeWidth:320,resizeHeight:180});q.push([performance.now(),b]);
  while(q.length>1&&performance.now()-q[1][0]>sim.lat){q.shift()[1].close()}
  const im=q[0][1];
  x.globalAlpha=1;x.fillStyle='#2a2622';x.fillRect(0,0,640,360);
  x.globalCompositeOperation='lighter';x.globalAlpha=.55;
  for(let r=0;r<180;r++){const a=sim.map(0,r/180),e=sim.map(0,(r+1)/180);x.drawImage(im,0,r,320,1,a[0],a[1],a[2],e[1]-a[1]+.0)}
  x.globalCompositeOperation='source-over';x.globalAlpha=1;
  for(const [u,v] of sim.feet){const p=sim.map(u,v),s=p[2]/530;
    x.fillStyle='#4a3d38';x.beginPath();x.ellipse(p[0],p[1],24*s,15*s,0,0,7);x.fill();
    x.fillStyle='#232836';x.fillRect(p[0]-13*s,p[1]-200*s,26*s,200*s)}
  for(let i=0;i<500;i++){x.fillStyle=`rgba(${Math.random()*255|0},${Math.random()*255|0},${Math.random()*255|0},.12)`;x.fillRect(Math.random()*640,Math.random()*360,3,3)}
 },40);
 return c.captureStream(25)};
window.col=(u,v)=>{const s=document.getElementById('stage');return [...s.getContext('2d').getImageData(u*s.width,v*s.height,1,1).data].slice(0,3).join()};
window.cc=(p,c)=>col(p[0]-.9/c*.40,p[1]);window.gridC=(c,r)=>{const a=[],W=(.9-.018*(c-1))/c,Q=(.73-.03*(r-1))/r;for(let j=0;j<r;j++)for(let i=0;i<c;i++)a.push([.05+i*(W+.018)+W/2,.17+j*(Q+.03)+Q*.6]);return a};
const ft=CanvasRenderingContext2D.prototype.fillText;window.log=[];CanvasRenderingContext2D.prototype.fillText=function(s,...a){s=''+s;if(/Tema:|Puntos|Ronda|Récord|Tiempo|Vidas|Secuencia|Gana|Empate/.test(s)&&log[log.length-1]!==s&&!log.slice(-3).includes(s))log.push(s);return ft.call(this,s,...a)};
'''
async def main():
 async with async_playwright() as p:
  ch=os.environ.get('PISO_CHROME');b=await p.chromium.launch(**({'executable_path':ch,'args':['--no-sandbox']} if ch else {}));pg=await b.new_page(viewport={'width':1280,'height':720})
  pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:m.type=='error' and print('con',m.text))
  await pg.add_init_script(INIT);await pg.goto(''+URL+'')
  await pg.screenshot(path=D+'setup.png')
  await pg.select_option('#tema',sys.argv[1]);await pg.evaluate("window.IDLE="+repr(sys.argv[2]));await pg.evaluate('log.length=0');await pg.click('#bCal');
  for i in range(60):
   await asyncio.sleep(1)
   if await pg.evaluate("log.some(x=>x.includes('Tema:'))||!document.getElementById('setup').hidden"):break
  print('cal',i,await pg.inner_text('#msg'));await asyncio.sleep(2)
  await pg.evaluate('sim.feet=[[.5,.5]]')
  await pg.keyboard.press('d');await asyncio.sleep(1.5);print(await pg.inner_text('#dt'))
  await pg.screenshot(path=D+'menu.png')
  # Menú de 8 baldosas (4 columnas x 2 filas): luz, lava, luche, memoria / duelo, conquista, sumas, otro tema
  MENU=['luz','lava','luche','memoria','duelo','conquista','sumas','tema']
  async def choose(i):
   i=MENU.index(i) if isinstance(i,str) else i
   x=[.156,.385,.615,.844][i%4];y=[.40,.70][i//4]
   await pg.evaluate("sim.feet=[]");await asyncio.sleep(2.5);await pg.evaluate(f"sim.feet=[[{x},{y}]]");await asyncio.sleep(3.2)
   await pg.evaluate("sim.feet=[];log.length=0")
  async def hud(): return await pg.evaluate("piso.hud")
  async def foot(*zs): # pone un pie en cada zona indicada por índice
   await pg.evaluate("ix=>{sim.feet=ix.map(i=>{const z=piso.zones[i];return [z.x+z.w/2,z.y+z.h*.7]})}",list(zs))
  async def back():
   await pg.evaluate("sim.feet=[]");await pg.keyboard.press('Escape');await asyncio.sleep(.5)
  async def chase(c,r,secs,until):
   for _ in range(int(secs/.15)):
    await pg.evaluate("([c,r])=>{const t=gridC(c,r).filter(p=>cc(p,c)=='46,230,107');if(t.length)sim.feet=t.slice(0,2)}",[c,r]);await asyncio.sleep(.15)
    if await pg.evaluate("s=>log.some(x=>x.includes(s))",until):break
  await pg.keyboard.press('d');await pg.evaluate('sim.feet=[]');await asyncio.sleep(.5)
  if await pg.is_visible('#setup'): print('setup visible')
  await pg.screenshot(path=D+'menu8.png')
  if 'luz' in JUEGOS:
   await choose('luz');await asyncio.sleep(1)
   # falso positivo: suelo vacío 6 s no debe sumar nada
   await asyncio.sleep(6);print('vacio',await pg.evaluate('log'))
   await pg.screenshot(path=D+'luz0.png')
   await pg.evaluate("sim.feet=[[.5,.5]]");await asyncio.sleep(.3)
   await chase(4,3,64,'Récord');print('luz',(await pg.evaluate('log'))[-3:]);await pg.evaluate("sim.feet=[]");await asyncio.sleep(2)
   await pg.screenshot(path=D+'fin.png');await back()
  if 'luche' in JUEGOS:
   await choose('luche');await asyncio.sleep(3);await pg.screenshot(path=D+'luche.png')
   await chase(6,3,50,'Récord');print('luche',(await pg.evaluate('log'))[-3:]);await pg.evaluate("sim.feet=[]");await asyncio.sleep(1.5);await back()
  if 'lava' in JUEGOS:
   await choose('lava');await asyncio.sleep(2.5)
   # esquivar 35 s
   await pg.evaluate("sim.feet=[gridC(5,3)[7]]")
   for k in range(260):
    await pg.evaluate("()=>{const g=gridC(5,3),f=sim.feet[0],c=cc(f,5);if(c=='255,217,26'){const s=g.filter(p=>cc(p,5)==IDLE);if(s.length)sim.feet=[s[Math.random()*s.length|0]]}}");await asyncio.sleep(.15)
    if k==30: await pg.screenshot(path=D+'lava.png')
   print('lava esquiva',await pg.evaluate('log'))
   for k in range(200):
    await pg.evaluate("()=>{const r=gridC(5,3).filter(p=>cc(p,5)=='255,59,31');if(r.length)sim.feet=[r[0]]}");await asyncio.sleep(.15)
    if await pg.evaluate("log.some(x=>x.includes('Récord'))"):break
   print('lava pisa',(await pg.evaluate('log'))[-5:]);await back()
  if 'memoria' in JUEGOS:
   await choose('memoria')
   # espera la primera secuencia y la anota mirando qué baldosa está verde
   async def mira():
    return await pg.evaluate("""()=>new Promise(r=>{const s=[];let p=-1;const f=()=>{const z=piso.zones,l=z.findIndex(q=>q.c==2);
      if(l>=0&&l!=p)s.push(l);p=l;if(/^Repite/.test(piso.hud.l))r(s);else setTimeout(f,40)};f()})""")
   for ronda in range(1,4):
    seq=await mira();print('memoria ronda',ronda,'secuencia',seq,'(esperada de largo',ronda,')',await hud())
    for k in seq:
     await foot(k);await asyncio.sleep(.75)
    await pg.evaluate("sim.feet=[]");await asyncio.sleep(.4);print('  tras repetirla:',await hud())
    if ronda==1: await pg.screenshot(path=D+'memoria.png')
   for v in range(3): # 3 errores seguidos: pisa una baldosa distinta de la primera
    seq=await mira();await foot((seq[0]+1)%6);await asyncio.sleep(1.2);await pg.evaluate("sim.feet=[]");print('  error',v+1,await hud())
   await asyncio.sleep(1);print('memoria fin',await hud(),(await pg.evaluate('log'))[-3:]);await pg.screenshot(path=D+'memoria_fin.png');await back()
  if 'duelo' in JUEGOS:
   await choose('duelo');await asyncio.sleep(3.5);await pg.screenshot(path=D+'duelo.png')
   for _ in range(int(50/.2)):
    h=await hud()
    if h['l'].startswith(('Gana','Empate')):break
    await pg.evaluate("()=>{const t=[0,1].map(s=>piso.zones.findIndex(z=>z.side===s&&z.c==2)).filter(i=>i>=0);sim.feet=t.map(i=>{const z=piso.zones[i];return [z.x+z.w/2,z.y+z.h*.7]})}")
    await asyncio.sleep(.2)
    if _==60: print('duelo a mitad',await hud())
   print('duelo fin',await hud());await back()
  if 'conquista' in JUEGOS:
   await choose('conquista');await asyncio.sleep(3.5)
   for _ in range(int(66/.25)):
    h=await hud()
    if h['r'].startswith('Récord'):break
    await pg.evaluate("()=>{const t=piso.zones.map((z,i)=>[z,i]).filter(([z])=>z.c!=2).map(([z,i])=>i);if(t.length){const z=piso.zones[t[Math.random()*t.length|0]];sim.feet=[[z.x+z.w/2,z.y+z.h*.7]]}}")
    await asyncio.sleep(.25)
    if _==100: print('conquista a mitad',await hud());await pg.screenshot(path=D+'conquista.png')
   print('conquista fin',await hud());await back()
  if 'sumas' in JUEGOS:
   await choose('sumas');await asyncio.sleep(3.5)
   print('sumas empieza',await hud(),len(await pg.evaluate('piso.zones')))
   async def pregunta():
    return await pg.evaluate("""()=>{const q=piso.hud.l.match(/^(\\d+) ([+−]) (\\d+)/);if(!q)return null;const r=q[2]=='+'?+q[1]+ +q[3]:q[1]-q[3];return piso.zones.findIndex(z=>z.label==''+r)}""")
   for _ in range(60):
    if await pregunta() is not None:break
    await asyncio.sleep(.2)
   for n in range(6):
    i=await pregunta()
    if i is None or i<0:await asyncio.sleep(.5);continue
    await foot(i);await asyncio.sleep(.8);await pg.evaluate("sim.feet=[]");await asyncio.sleep(.5);print('sumas',n+1,await hud())
   i=await pregunta();await foot((i+1)%4);await asyncio.sleep(1.2);await pg.evaluate("sim.feet=[]");print('sumas error (resta 3 s)',await hud())
   await pg.screenshot(path=D+'sumas.png')
   for _ in range(int(70/.3)): # resuelve hasta que termina el tiempo
    h=await hud()
    if h['l'].startswith('Puntos'):break
    i=await pregunta()
    if i is not None and i>=0:await foot(i);await asyncio.sleep(.7);await pg.evaluate("sim.feet=[]");await asyncio.sleep(.5)
    else:await asyncio.sleep(.3)
   print('sumas fin',await hud(),(await pg.evaluate('log'))[-3:]);await back()
  await b.close()
asyncio.run(main())
