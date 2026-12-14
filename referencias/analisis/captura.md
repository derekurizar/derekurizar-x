# Captura de métricas con Claude in Chrome (/analyze-improve)

Solo lectura: no se hace clic en nada que publique, edite, borre o acepte; no se descargan archivos. Todo corre en
**una pestaña nueva** del grupo MCP (cerrarla al terminar) con las sesiones que el usuario ya tiene abiertas. Si una
plataforma pide iniciar sesión, se salta y se dice en el reporte (nunca se escribe una contraseña).

**Operación** (medido el 2026-12-11, m862):

- **Una plataforma a la vez y en la pestaña visible.** Con la pestaña en segundo plano los iframes de TikTok Studio no
  pintan y la lectura devuelve `null`; no se adelanta otra plataforma en una segunda pestaña.
- **Volcar y guardar cada plataforma en cuanto termina** (textarea → `pbpaste`), antes de navegar a la siguiente.
- **No cerrar la primera pestaña del grupo** mientras otra guarda estado en `window`: Chrome disuelve el grupo y esa
  pestaña queda fuera de alcance. Se trabaja en una sola pestaña y se cierra al final.
- La salida de `javascript_tool` se bloquea si trae `location.href` con parámetros: devolver `location.pathname`.
- **Los rótulos cambian** (los cuatro fragmentos dejaron de leer entre el 2026-11-03 y el 2026-12-11). Antes de lanzar
  el bucle de una plataforma, leer UNA publicación y comprobar que cada campo sale; si un rótulo cambió, mirar el texto
  de la página (`document.body.innerText`) y ajustar la expresión aquí.

**Cómo sale el JSON de Chrome**: la salida de `javascript_tool` se corta cerca de 1 KB. El fragmento de cada plataforma
deja el JSON en un `<textarea>` fijo arriba a la izquierda; luego `computer left_click (150, 60)` → `key cmd+a cmd+c` y
en Bash `pbpaste > sesiones/_analisis/<fecha>/captura_<plataforma>.json`. Comprueba con
`python3 -c "import json;json.load(open(...))"`. Un bucle largo (> 40 s) se lanza sin `await` (`(async()=>{…})()`) y se
consulta su bandera (`window.__done`) en otra llamada: así no se vence el límite de 45 s de `javascript_tool`.

Formato común (lo normaliza `scripts/metricas.py importar`; los números pueden ir como texto «3,184», «39K», «5.6%»):

```json
{"plataforma": "tiktok|youtube|instagram|facebook", "fecha": "AAAA-MM-DD",
 "publicaciones": [{"post_id": "…", "url": "…", "titulo": "…", "fecha_pub": "AAAA-MM-DDTHH:MM", "duracion_s": 172,
   "views": "37K", "likes": 675, "comments": 26, "shares": 127, "saves": 254, "follows": 35, "avg_s": 44.2,
   "completion": "10.5%", "viewed_pct": "70.1%", "views_3s": 96, "views_1m": 14, "distribucion": "+1.1",
   "trafico": {"para_ti": "81.4%", "buscar": "12.1%"}, "busquedas": [{"termino": "pollo campero", "pct": "38.2%"}],
   "curva": [1, 0.85, 0.74]}]}
```

Campos de los videos largos de YouTube (m221): `formato` (`short`|`largo`), `impresiones`, `ctr` (CTR de la
miniatura), `curva_pct` (retención en puntos parejos de 0 a 100 % de la duración; `importar` la vuelve curva por
segundo con `duracion_s`) y `capitulos` `[{"t": 141.2, "titulo": "La caída", "retencion": "61.5%"}]` (t en segundos,
creciente, el primero en 0; `retencion` opcional). Las fuentes de `trafico` pueden ir con el nombre que muestra el
Studio («Para ti», «Buscar», «Perfil personal», «Búsqueda de YouTube», «Videos sugeridos», «Feed de Shorts»…):
`importar` las normaliza (`para_ti`, `buscar`, `perfil`, `busqueda_youtube`, `sugeridos`, `shorts`…) y **rechaza la
captura** (exit 2) si trae una que no conoce (`metricas.FUENTES_TRAFICO`); «<1%» cuenta como 1 %. M17 revisa los
rangos (ctr y tráfico en 0–1, tráfico que no pasa de 100 %, capítulos en orden y dentro de la duración).

## TikTok Studio (`https://www.tiktok.com/tiktokstudio/content?lang=es`)

1. **Lista** (scroll virtual: se acumula mientras baja, empezando arriba). Cada fila trae duración · título · fecha
   («3 nov, 15:02» o «16 oct 2025, 11:09») · privacidad · vistas · me gusta · comentarios, pero **la fecha se busca por
   su forma, no por su posición**: una fila anclada mete «Anclado» antes de la fecha y una «Contenido en revisión» no
   trae fecha (queda con `estado` y se fecha después con «Publicado el D/M/AAAA» de su analítica).

```js
await new Promise(r=>setTimeout(r,3000));
const MES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sept:9,sep:9,oct:10,nov:11,dic:12};
const ANIO=String(new Date().getFullYear()); const RE=/^(\d+) (\w+)\.?(?: (\d{4}))?, (\d+:\d+)$/;
function fecha(s){const m=s.match(RE); if(!m) return ''; return (m[3]||ANIO)+'-'+String(MES[m[2].toLowerCase()]).padStart(2,'0')+'-'+m[1].padStart(2,'0')+'T'+m[4].padStart(5,'0');}
function dur(s){const [a,b]=s.split(':').map(Number); return a*60+b;}
window.__lst=window.__lst||{};
const sc=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+50 && /auto|scroll/.test(getComputedStyle(e).overflowY));
for(const s of sc) s.scrollTop=0; window.scrollTo(0,0); await new Promise(r=>setTimeout(r,1500));
for(let i=0;i<60;i++){
 document.querySelectorAll('a[href*="/video/"]').forEach(a=>{let r=a; for(let k=0;k<8&&r.parentElement;k++){ r=r.parentElement; if(r.innerText && r.innerText.split('\n').length>6) break;}
   const t=r.innerText.split('\n').map(s=>s.trim()).filter(Boolean); const id=a.href.split('/').pop(); if(window.__lst[id]) return; const di=t.findIndex(s=>RE.test(s));
   if(di>0) window.__lst[id]={post_id:id,url:a.href,duracion_s:dur(t[0]),titulo:t.slice(1,di).filter(s=>!/^(Fijado|Anclado|Pinned)$/i.test(s)).join(' '),fecha_pub:fecha(t[di]),privacidad:t[di+1],views:t[di+2],likes:t[di+3],comments:t[di+4]};
   else { const pi=t.findIndex(s=>/^(Solo yo|Todo el mundo|Amigos)$/.test(s));   // sin fecha: «Contenido en revisión»
     window.__lst[id]={post_id:id,url:a.href,duracion_s:dur(t[0]),titulo:t[1],fecha_pub:'',estado:t.slice(2,pi).join(' '),privacidad:t[pi],views:t[pi+1],likes:t[pi+2],comments:t[pi+3]}; } });
 for(const s of sc) s.scrollTop+=450; window.scrollBy(0,450); await new Promise(r=>setTimeout(r,550));
}
const v=Object.values(window.__lst); JSON.stringify({n:v.length, sinfecha:v.filter(x=>!x.fecha_pub).map(x=>[x.titulo.slice(0,30),x.estado])})
```

   El total está arriba («Publicaciones: 106»): si `n` queda corto, repetir el fragmento (acumula). Una fila sin fecha
   o «Solo yo» va al reporte (una publicación en revisión o privada no se distribuye).

2. **Analítica por video** (en un iframe del mismo origen; la curva de retención por segundo está en los props de
   React del gráfico: `data = [{x: "0", y: 1}, {x: "1000", y: 0.83}, …]`). Solo las publicaciones desde `desde` y las
   que quedaron sin fecha. ≈ 2.5 s por video con la pestaña visible.

```js
function avgS(a){ if(!a) return null; const m=a.replace(/\s/g,'').match(/^(?:(\d+)h:?)?(?:(\d+)m:?)?([\d.]+)s?$/);   // «19.46s» · «1m:05s»
  return m? (Number(m[1]||0)*3600)+(Number(m[2]||0)*60)+Number(m[3]) : parseFloat(a); }
async function grab(id){
 const fr=document.createElement('iframe'); fr.style.cssText='width:1400px;height:3000px;position:fixed;left:-5000px;top:0';
 fr.src='/tiktokstudio/analytics/'+id+'?lang=es'; document.body.appendChild(fr); let res=null;
 for(let t=0;t<40 && !res;t++){ await new Promise(r=>setTimeout(r,800));
  try{ const d=fr.contentDocument;
   for(const c of d.querySelectorAll('canvas')){ let p=c,key; while(p && !(key=Object.keys(p).find(k=>k.startsWith('__reactFiber')))) p=p.parentElement; if(!p) continue;
     let f=p[key],dep=0; while(f&&dep<10){const pr=f.memoizedProps; if(pr&&Array.isArray(pr.data)&&pr.data[0]&&pr.data[0].x==='0'&&pr.data.length>5){res={curva:pr.data.map(o=>o.y)};break;} f=f.return;dep++;} if(res) break; }
   if(res){ const tx=d.body.innerText.replace(/\n+/g,'\n'); const g=re=>{const m=tx.match(re); return m?m[1]:null;};
     const top=tx.slice(tx.indexOf('Publicado el')).split('\n').slice(1,6);
     Object.assign(res,{views:top[0],likes:top[1],comments:top[2],shares:top[3],saves:top[4]});
     res.avg_s=avgS(g(/promedio de visualización\n([^\n]+)/));
     res.completion=g(/vídeo completo\n([\d.,]+%)/);
     res.follows=g(/Nuevos seguidores\n([^\n]+)/);          // «1.3K», «400», «0»: la línea entera (con `(\d+)` «1.3K» se leía 1)
     res.publicado=g(/(Publicado el[^\n]*)/);                // «Publicado el 5/11/2026»: la fecha de una fila sin fecha
     res.trafico={}; for(const f of ['Para ti','Buscar','Perfil personal','Siguiendo','Sonido','Otros']){ const v=g(new RegExp(f+'\\n([\\d.,<]+%)')); if(v) res.trafico[f]=v; }
     const ib=tx.indexOf('Términos de búsqueda'); res.busquedas=[];
     if(ib>=0){ const L=tx.slice(ib).split('\n').slice(1,24); for(let i=0;i+1<L.length && res.busquedas.length<10;i++) if(/^[\d.,<]+%$/.test(L[i+1])){ res.busquedas.push({termino:L[i],pct:L[i+1]}); i++; } } } }catch(e){} }
 if(!res){ try{ (window.__fallos=window.__fallos||[]).push([id,(fr.contentDocument.body.innerText||'').replace(/\n+/g,' | ').slice(300,800)]); }catch(e){} }
 fr.remove(); return res; }
window.__an={}; window.__done=false; window.__fallos=[]; const DESDE='2026-10-19';   // ← el `desde` del comando
const ids=Object.values(window.__lst).filter(x=>x.fecha_pub>=DESDE || !x.fecha_pub).map(x=>x.post_id);
(async()=>{ for(const id of ids) window.__an[id]=await grab(id); window.__done=true; })(); 'started '+ids.length
```

   Tras el primer minuto, comprobar una muestra (`follows`, `avg_s`, la curva con ~1 punto por segundo). `window.__fallos`
   guarda el texto de la página de cada video que no se pudo leer: si se llena, la pestaña quedó en segundo plano o
   cambió un rótulo.

   **Tráfico de «Buscar»** (m221): la tarjeta «Fuente de tráfico» lista Para ti, Buscar, Perfil personal, Siguiendo,
   Sonido y Otros; el fragmento las guarda con el nombre del Studio (`importar` las normaliza). Cuando hubo búsquedas,
   debajo sale «Términos de búsqueda» (término y su %): van en `busquedas` (hasta 10). Un video sin búsquedas no trae la
   sección y `busquedas` queda vacío (no es una falla).

3. **Volcar** (cuando `window.__done`): el textarea con `{plataforma:'tiktok', fecha, publicaciones: lista ⊕ analítica}`.
   En Bash, tras `pbpaste`, una publicación sin `fecha_pub` toma la de `publicado` (D/M/AAAA → AAAA-MM-DD).

```js
const pubs=Object.values(window.__lst).map(x=>{const a=Object.assign({},window.__an[x.post_id]||{}); if(x.fecha_pub) delete a.publicado;
  return Object.assign({},x,a,{views:a.views||x.views,likes:a.likes||x.likes,comments:a.comments||x.comments});});
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'tiktok',fecha:new Date().toISOString().slice(0,10),publicaciones:pubs});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta); ta.value.length
```

## YouTube Studio · Shorts (`https://studio.youtube.com/channel/UC/videos/short`)

La URL `/channel/UC/videos/short` redirige al canal propio; la lista trae 30 por página, de la más nueva a la más vieja
(la segunda página solo hace falta si `desde` es anterior a la última fila). La analítica de cada video redirige a
`/analytics/hub_overview`, `hub_reach` y `hub_engagement` (2026-12-11): **todo lo del Short está en «Interacción»**
(`tab-interest_viewers` → `hub_engagement`) y el número va antes del rótulo («62,8 % Se quedaron viendo», «0:25
Duración media de las visualizaciones 45 % Porcentaje medio visto»). Se lee en un iframe, sin `await` (≈ 3.5 s por Short;
uno con muy pocas vistas no trae la tarjeta «Momentos clave» y espera ≈ 10 s). Un Short con pocas vistas se revisa en
`/video/<id>/edit` («Debes responder a esta pregunta» en Audiencia = la subida quedó sin la pregunta «hecho para niños»
y no se distribuye).

```js
await new Promise(r=>setTimeout(r,4000));
const MES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sept:9,sep:9,oct:10,nov:11,dic:12};
window.__yl=[...document.querySelectorAll('ytcp-video-row')].map(r=>{const a=r.querySelector('a[href*="/video/"]'); const id=a.href.match(/video\/([^/]+)/)[1];
 const t=r.innerText.split('\n').map(s=>s.trim()).filter(Boolean);
 const d=t.find(s=>/^\d+ (ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic) \d{4}$/.test(s))||'';   // con `\w+` un Short titulado «13 November 2026» casaba
 const m=d.split(' '); const di=t.indexOf(d); const [mm,ss]=t[0].split(':').map(Number);
 return {post_id:id,url:'https://youtube.com/shorts/'+id,titulo:t[1],duracion_s:mm*60+ss,formato:'short',visibilidad:t[di-1],fecha_pub:m.length==3?m[2]+'-'+String(MES[m[1]]).padStart(2,'0')+'-'+m[0].padStart(2,'0'):'',views:t[di+2],comments:t[di+3]};});
const DESDE='2026-10-19'; window.__ya={}; window.__ydone=false;   // ← el `desde` del comando
async function grab(id){ const fr=document.createElement('iframe'); fr.style.cssText='width:1400px;height:2500px;position:fixed;left:-5000px;top:0';
 fr.src='/video/'+id+'/analytics/tab-interest_viewers/period-default'; document.body.appendChild(fr); let out=null;
 for(let t=0;t<25&&!out;t++){ await new Promise(r=>setTimeout(r,1000)); try{ const tx=fr.contentDocument.body.innerText.replace(/\s+/g,' ');
   const a=tx.match(/(\d+):(\d+) Duración media de las visualizaciones ([\d,.]+) ?% Porcentaje medio visto/)   // la tarjeta «Momentos clave»
        || (t>=10 && tx.match(/Duración media de las visualizaciones (\d+):(\d+)/));                          // pocas vistas: solo la de arriba
   const m=tx.match(/([\d,.]+) ?% Se quedaron viendo/);
   if(a && (m || t>=10)){ out={avg_s:Number(a[1])*60+Number(a[2])}; if(m) out.viewed_pct=m[1].replace(',','.')+'%';
     const lk=tx.match(/Me gusta (\d[\d.,]*)/), sh=tx.match(/veces se ha compartido (\d[\d.,]*)/);
     if(lk) out.likes=lk[1]; if(sh) out.shares=sh[1]; } }catch(e){} }
 fr.remove(); return out; }
const L=window.__yl.filter(x=>x.fecha_pub>=DESDE);
(async()=>{ for(const x of L) window.__ya[x.post_id]=await grab(x.post_id); window.__ydone=true; })(); JSON.stringify({n:window.__yl.length, desde:L.length})
```

Volcar: `publicaciones = __yl ⊕ __ya` en el textarea (como en TikTok), `plataforma: 'youtube'`. Las vistas vienen con
punto de miles («1.211»): `metricas.num` las lee. La **curva de retención** del Short («Retención de la audiencia») existe
desde 2026, pero en un iframe fuera de pantalla no se dibuja: se lee como la de los largos (abajo), navegando al video, y
solo vale la pena en un Short con ≥ 300 vistas. Empieza sobre 100 % por las repeticiones (M17 admite hasta 150 %).

## YouTube Studio · videos largos (`https://studio.youtube.com/channel/UC/videos/upload`)

Los largos de `/youtube-long` (m221) están en la pestaña «Videos» (`/videos/upload`), no en «Shorts». Son pocos: de la
lista se anotan a mano `post_id`, duración, fecha, vistas y comentarios, y cada uno se lee **navegando a sus páginas**
(no en un iframe: la gráfica de retención solo se dibuja a la vista). Lo leído se acumula en `sessionStorage` porque cada
navegación borra `window`.

| Página | Lo que se lee | Campo |
|---|---|---|
| `/video/<id>/analytics/tab-reach_viewers/period-default` (Cobertura → `hub_reach`) | «Impresiones de la miniatura 385,6 K», «Porcentaje de clics de las miniaturas 5,0 %» y «Cómo encontraron el vídeo los usuarios» | `impresiones`, `ctr`, `trafico` |
| `/video/<id>/analytics/tab-interest_viewers/period-default` (Interacción → `hub_engagement`) | «6:07 Duración media de las visualizaciones 49 % Porcentaje medio visto», me gusta, compartidos, comentarios y la gráfica «Momentos clave de retención de la audiencia» (bajar la página 5 pasos de rueda antes de leer) | `avg_s`, `likes`, `shares`, `comments`, `curva_pct` |
| `/video/<id>/edit` (Detalles) | el título publicado y las marcas de tiempo de la descripción («0:00 La pregunta»): los dos primeros `#textbox` | `titulo`, `capitulos` |

- **CTR de la miniatura**: es el de las impresiones en YouTube; con < 1,000 impresiones el Studio lo da pero no se
  compara (lo dice el reporte).
- **Fuentes de tráfico**: el Studio las nombra «Funciones de exploración», «Vídeos sugeridos», «Búsqueda de YouTube»,
  «Páginas de canal», «Directa o desconocida», «Sitios o aplicaciones externos», «Otros»; `importar` las normaliza
  (`metricas.ALIAS_TRAFICO`) y rechaza una que no conozca.
- **Retención**: el `svg` que trae «%» y un `path.line-series` (100 puntos sobre el eje de la duración, 0–100 %). Las
  marcas del eje son `text` «105 % / 70 % / 35 % / 0 %» (el espacio es duro: `\s*%`). De coordenadas a porcentaje:
  `pct = marca_alta × (y0 − (y + off)) / (y0 − y_alta)`, con `off = top(path) − min(y)`. Comprobado el 2026-12-11: La
  Línea da 72.4 % en el punto del 0:30 y el Studio dice «73,1 % siguen viendo en el 00:30». Se guarda en `curva_pct` y
  `importar` la interpola a una curva por segundo con `duracion_s`; puede pasar de 100 % donde se repite (M17 admite
  hasta 150 %).
- **Capítulos**: las marcas de la descripción publicada (las mismas que `memoria/youtube.json → capitulos`); si falta
  la `retencion` de cada uno, `metricas.py alinear` la calcula sobre la curva.
- **Título**: comparar el publicado con el de `memoria/youtube.json` (el 2026-12-11 uno terminaba en «…su dinerovideo»).

En cada página, tras `navigate` y 6–7 s de espera (y la rueda en Interacción), con `ID` = el video:

```js
// Cobertura
const tx=document.body.innerText.replace(/\s+/g,' '); const o={};
const n=s=>{ s=s.replace(/\s/g,''); let m=1; if(/K$/i.test(s)){m=1e3;s=s.slice(0,-1);} else if(/M$/i.test(s)){m=1e6;s=s.slice(0,-1);} return m>1? Math.round(parseFloat(s.replace(',','.'))*m) : Number(s.replace(/[.,]/g,'')); };
const im=tx.match(/Impresiones de la miniatura ([\d.,]+(?: ?[KM])?)/), ct=tx.match(/Porcentaje de clics de las miniaturas ([\d,.]+) ?%/);
if(im) o.impresiones=n(im[1]); if(ct) o.ctr=ct[1].replace(',','.')+'%';
const i=tx.indexOf('Cómo encontraron el vídeo'); const seg=i>=0?tx.slice(i,i+700):''; o.trafico={};
for(const k of ['Funciones de exploración','Vídeos sugeridos','Búsqueda de YouTube','Páginas de canal','Directa o desconocida','Otros','Feed de Shorts','Listas de reproducción','Notificaciones','Pantallas finales']){ const m=seg.match(new RegExp(k+' ([\\d,.]+) ?%')); if(m) o.trafico[k]=m[1].replace(',','.')+'%'; }
const ex=seg.match(/Sitios o aplicaciones externos .{0,80}?Porcentaje de tráfico total ([\d,.]+) ?%/); if(ex) o.trafico['Sitios o aplicaciones externos']=ex[1].replace(',','.')+'%';
const c=JSON.parse(sessionStorage.getItem('__cap')||'{}'); c[ID]=Object.assign(c[ID]||{},o); sessionStorage.setItem('__cap',JSON.stringify(c)); JSON.stringify(o)
```

```js
// Interacción (con la gráfica a la vista)
const tx=document.body.innerText.replace(/\s+/g,' '); const o={};
const a=tx.match(/(\d+):(\d+) Duración media de las visualizaciones ([\d,.]+) ?% Porcentaje medio visto/); if(a) o.avg_s=Number(a[1])*60+Number(a[2]);
const lk=tx.match(/Me gusta (\d[\d.,]*)/), sh=tx.match(/veces se ha compartido (\d[\d.,]*)/), cm=tx.match(/Comentarios Desde la publicación (\d[\d.,]*)/);
if(lk) o.likes=lk[1]; if(sh) o.shares=sh[1]; if(cm) o.comments=cm[1];
const s=[...document.querySelectorAll('svg')].find(s=>/%/.test(s.textContent)&&s.querySelector('path.line-series'));
if(s){ const r=s.getBoundingClientRect(), p=s.querySelector('path.line-series'), pb=p.getBoundingClientRect();
  const pts=[...p.getAttribute('d').matchAll(/[ML]([\d.\-]+),([\d.\-]+)/g)].map(q=>[Number(q[1]),Number(q[2])]);
  const tk=[...s.querySelectorAll('text')].map(e=>{const b=e.getBoundingClientRect(); const m=e.textContent.trim().match(/^(\d+)\s*%$/); return m?[Number(m[1]), b.top+b.height/2-r.top]:null;}).filter(Boolean);
  if(tk.length>1 && pts.length>10){ const top=tk.reduce((x,y)=>y[0]>x[0]?y:x,tk[0]), cero=tk.find(x=>x[0]==0), off=(pb.top-r.top)-Math.min(...pts.map(q=>q[1]));
    o.curva_pct=pts.map(q=>Math.round(top[0]*(cero[1]-(q[1]+off))/(cero[1]-top[1])*10)/10); } }
const c=JSON.parse(sessionStorage.getItem('__cap')||'{}'); c[ID]=Object.assign(c[ID]||{},o); sessionStorage.setItem('__cap',JSON.stringify(c)); JSON.stringify(Object.assign({},o,{curva_pct:(o.curva_pct||[]).length}))
```

```js
// Detalles
const tb=[...document.querySelectorAll('#textbox')]; const des=(tb[1]||{}).innerText||'';
const caps=[...des.matchAll(/^(?:(\d+):)?(\d+):(\d{2})\s+(.+)$/gm)].map(m=>({t:(Number(m[1]||0)*3600)+Number(m[2])*60+Number(m[3]),titulo:m[4].trim()}));
const c=JSON.parse(sessionStorage.getItem('__cap')||'{}'); c[ID]=Object.assign(c[ID]||{},{titulo:((tb[0]||{}).innerText||'').trim(),capitulos:caps}); sessionStorage.setItem('__cap',JSON.stringify(c)); caps.length
```

Volcar: `publicaciones = {post_id, url: 'https://youtube.com/watch?v='+id, formato: 'largo', duracion_s, fecha_pub, views,
comments} ⊕ sessionStorage.__cap[id]`, `plataforma: 'youtube'`, en su propio archivo (`captura_youtube_largos.json`) o
junto a los Shorts; `formato` los distingue y `vincular` casa un largo solo con un registro de `youtube.json` de su
duración (± 12 s). En la página de Detalles solo se hace clic en el textarea propio: nada del formulario.

## Facebook (`https://www.facebook.com/professional_dashboard/content/content_library`)

Tabla de la Biblioteca de contenido (últimos 30 días; no es virtual: carga todas las filas). La interfaz sale en español o
en inglés según la sesión y el fragmento lee las dos: «Publicada • » / «Published • » y, en la línea siguiente, «Hoy a
las 10:39 a. m.», «Ayer a las 5:17 p. m.», «5 de dic. a las 9:30 a. m.» o «Today at…», «Nov 3 at 3:02 PM» (con espacios
finos). Después van once columnas: Visualizaciones · Espectadores · Interacción · Seguidores nuevos · Impresiones ·
Comentarios · Distribución («+0,4x») · Tiempo de reproducción · Tiempo promedio («16 min 11 s», «13 s») ·
Visualizaciones de 3 segundos · de 1 minuto. Los miles van con punto («2.371») y los decimales con coma. No muestra el id
ni la duración: `post_id` = la fecha y hora (AAAAMMDDHHMM); `vincular` usa fecha y título. Una «Historia con foto» y
una fila compartida de otra página (sin «Publicada») no entran.

```js
await new Promise(r=>setTimeout(r,5000));
const MES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,sept:9,oct:10,nov:11,dic:12,jan:1,apr:4,aug:8,dec:12};
function fecha(s){ const hoy=new Date(); let d; const m=s.replace(/[  ]/g,' ').match(/(Hoy|Ayer|Today|Yesterday|(\d+) de (\w+)\.?|(\w{3}) (\d+)) (?:a las|at) (\d+):(\d+)\s*(a|p)\.?\s*m/i); if(!m) return '';
 if(/^(Hoy|Today)$/i.test(m[1])) d=new Date(hoy); else if(/^(Ayer|Yesterday)$/i.test(m[1])){d=new Date(hoy); d.setDate(d.getDate()-1);} else d=new Date(hoy.getFullYear(),MES[(m[3]||m[4]).toLowerCase()]-1,Number(m[2]||m[5]));
 const h=Number(m[6])%12+(m[8].toLowerCase()=='p'?12:0); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'T'+String(h).padStart(2,'0')+':'+m[7]; }
function secs(s){ if(!s||/‑‑|--/.test(s)) return null; let t=0; const h=s.match(/(\d+)\s*h/), mi=s.match(/(\d+)\s*m(?:in)?\b/), se=s.match(/(\d+)\s*s\b/); if(h)t+=h[1]*3600; if(mi)t+=mi[1]*60; if(se)t+=Number(se[1]); return t; }
function n(s){ if(s==null||/‑‑|--/.test(s)||!String(s).trim()) return null; s=String(s).replace(/[  \s]/g,''); let m=1; if(/mil$/i.test(s)){m=1e3;s=s.slice(0,-3);} else if(/K$/i.test(s)){m=1e3;s=s.slice(0,-1);} else if(/M$/.test(s)){m=1e6;s=s.slice(0,-1);}
 if(m>1) return Math.round(parseFloat(s.replace(',','.'))*m); return Number(/^\d{1,3}([.,]\d{3})+$/.test(s)? s.replace(/[.,]/g,'') : s.replace(',','.')); }
const INV=/[\s\u200b-\u200f\u2060\ufeff]/g;   // m925: una línea con caracteres invisibles no es el título
function leer(filas,raros){ const L=document.body.innerText.split('\n');
 for(let j=0;j<L.length;j++) if(/^Publi(cad|shed)/.test(L[j]) && /(a las|at) \d/.test(L[j+1]||'')){ let k=j-1; while(k>0&&!L[k].replace(INV,'')) k--; const v=L.slice(j+2,j+13); const f=fecha(L[j+1]);
   if(/^(Historia con foto|Historia con v[ií]deo|Sin contenido de texto|Photo story|No text content)/.test(L[k])) continue;
   const key=f+'|'+L[k].slice(0,40);   // una historia y un reel pueden salir en el mismo minuto
   // m925: una fila a medio pintar (vistas vacías, «Publicada •» en distribución) no se guarda; la última lectura buena manda
   if(!(/^[\d.,  ]+(mil|K|M)?$/i.test((v[0]||'').trim()) && /x$/.test((v[6]||'').trim()))){ if(raros) raros.push([f,v.slice(0,11).map(s=>s.slice(0,12))]); continue; }
   filas.set(key,{post_id:f.replace(/\D/g,''),url:'',titulo:L[k].trim(),fecha_pub:f,views:n(v[0]),likes:n(v[2]),follows:n(v[3]),comments:n(v[5]),
     distribucion:(v[6]||'').replace('x','').replace('−','-').replace(',','.').replace(/^--$/,''),avg_s:secs(v[8]),views_3s:n(v[9]),views_1m:n(v[10])}); } }
const filas=new Map(); const sc=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+80 && /auto|scroll/.test(getComputedStyle(e).overflowY));
for(const s of sc) s.scrollTop=0; await new Promise(r=>setTimeout(r,1000)); let quieto=0;
for(let i=0;i<45 && quieto<8;i++){ const antes=filas.size; leer(filas,null);
 quieto = filas.size==antes ? quieto+1 : 0;
 for(const s of sc) s.scrollTop+=400; window.scrollBy(0,400); await new Promise(r=>setTimeout(r,700)); }
await new Promise(r=>setTimeout(r,1500)); const raros=[]; leer(filas,raros);   // m925: una pasada más con la tabla ya cargada
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'facebook',fecha:new Date().toISOString().slice(0,10),publicaciones:[...filas.values()]});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta);
JSON.stringify({n:filas.size, raros, ej:[...filas.values()][1]})
```

Comprobar en la muestra (`ej`) que las once columnas cayeron en su campo y que `raros` quede vacío: lista las filas que en la última pasada todavía no traían un número en Visualizaciones o la «x» de la distribución (m925, 2026-12-13: con la versión anterior, que guardaba la PRIMERA lectura de cada fila, 10 de 26 salieron con las columnas a medio pintar). Si `raros` no está vacío, esperar y volver a correr el fragmento. Dos subidas de la misma pieza (la primera con
pocas vistas y la segunda días después) son dos filas: `vincular` las liga a la misma pieza y el reporte lo dice.

## Instagram (`https://www.instagram.com/accounts/insights/content/?media_type=all&metric=accounts_engaged&sort_by=highest&timeframe=30&view_type=card`)

La cuadrícula no expone ids y carga de 20 en 20 (bajar la página cuando falte la tarjeta `i`; el 2026-12-11 hubo 43). Se
abre cada tarjeta con un clic por JS (`img → 3 padres → click()`), se lee `/insights/media/<id>/` y se vuelve con
`history.back()` (≈ 3.5 s por tarjeta); caption, fecha y duración salen de la API web del mismo origen
(`/api/v1/media/<id>/info/` con la cabecera `x-ig-app-id: 936619743392459`). Rótulos de la página de estadísticas
(2026-12-11): «Visualizaciones / Visualizaciones / 45.765», «Me gusta», «Comentarios», «Veces que se guardó», «Veces que
se compartió» y, bajo «Actividad del perfil», «Seguidores»; «No seguidores 91.9%» es la parte de las vistas que no
viene de seguidores. La web no da curva ni tiempo medio de los reels.

```js
window.__ig=[]; window.__igdone=false;
(async()=>{ for(let i=0;i<80;i++){
  for(let t=0;t<24 && document.querySelectorAll('main img').length<=i;t++){ window.scrollTo(0,document.body.scrollHeight); await new Promise(r=>setTimeout(r,500)); }
  const img=document.querySelectorAll('main img')[i]; if(!img) break; let p=img; for(let k=0;k<3;k++) p=p.parentElement; p.click();
  let tx=''; for(let t=0;t<24;t++){ await new Promise(r=>setTimeout(r,400)); if(/insights\/media\/\d+/.test(location.href) && /Veces que se (ha )?compart/.test(document.body.innerText)){ tx=document.body.innerText; break; } }
  window.__ig.push({id:(location.href.match(/media\/(\d+)/)||[])[1], tx:tx.slice(0,1500)}); history.back();
  for(let t=0;t<20;t++){ await new Promise(r=>setTimeout(r,300)); if(!/insights\/media/.test(location.href) && document.querySelectorAll('main img').length>0) break; }
  await new Promise(r=>setTimeout(r,900)); }
 window.__igdone=true; })(); 'started'
```

Tras 30 s, comprobar que `window.__ig` trae `id` y `tx` (si `tx` sale vacío, cambió un rótulo: abrir
`/insights/media/<id>/` y mirar el texto). Luego, con `window.__igdone`:

```js
const g=(tx,re)=>{const m=tx.match(re); return m?m[1]:null;}; const n=s=>s==null?null:Number(String(s).replace(/[.,\s]/g,''));
const vistos=new Set(); const L=window.__ig.filter(x=>x.id&&x.tx&&!vistos.has(x.id)&&vistos.add(x.id)); const pubs=[];
async function uno(x){ const info=await fetch('/api/v1/media/'+x.id+'/info/',{headers:{'x-ig-app-id':'936619743392459'},credentials:'include'}).then(r=>r.json()).catch(()=>({}));
 const it=(info.items||[])[0]||{}; const ts=it.taken_at? new Date(it.taken_at*1000-6*3600*1000): null;   // hora de Guatemala (UTC−6)
 return {post_id:x.id, url: it.code?'https://www.instagram.com/reel/'+it.code+'/':'', titulo:((it.caption||{}).text||'').split('\n')[0].slice(0,150),
   fecha_pub: ts? ts.toISOString().slice(0,16):'', duracion_s: it.video_duration||null,
   views:n(g(x.tx,/Visualizaciones\n(?:Visualizaciones\n)?([\d.,]+)/)), likes:n(g(x.tx,/Me gusta\n([\d.,]+)/)), comments:n(g(x.tx,/Comentarios\n([\d.,]+)/)),
   saves:n(g(x.tx,/guard(?:ó|ado)\n([\d.,]+)/)), shares:n(g(x.tx,/compart(?:ió|ido)\n([\d.,]+)/)), follows:n(g(x.tx,/Actividad del perfil\n[\d.,]+\nSeguidores\n([\d.,]+)/))}; }
for(let i=0;i<L.length;i+=6) pubs.push(...await Promise.all(L.slice(i,i+6).map(uno)));
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'instagram',fecha:new Date().toISOString().slice(0,10),publicaciones:pubs});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta);
JSON.stringify({n:pubs.length, sinfecha:pubs.filter(p=>!p.fecha_pub).length, sinviews:pubs.filter(p=>p.views==null).length})
```

Instagram escribe los miles con punto («45.765») o sin separador («2251»): el fragmento ya entrega números. `taken_at`
está en UTC; se le restan 6 h (Guatemala) para que la fecha y la hora sean las locales.
