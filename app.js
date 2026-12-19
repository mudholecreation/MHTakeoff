import * as pdfjs from './vendor/pdfjs/pdf.min.mjs';
import {TYPES,distance,constrained,feet,quantity,pointLineDistance,totals,validStackCount,isStack,shelfLineLabel,validVariable,customLineLabel,upgradeProject,normalizeCountName,validCountName,countKey,countName,itemLabel,countGroups,rateForItem} from './measure.mjs?v=1.7.1';
import {normalizeSettings,defaultRates,defaultCountRates,readStoredSettings,storeSettings} from './settings.mjs?v=1.7.1';
let programSettings,settingsWarning='';
try{programSettings=readStoredSettings(globalThis.localStorage)}
catch(err){programSettings=normalizeSettings();settingsWarning='Saved settings could not be read. Default values are loaded.'}
const $=id=>document.getElementById(id);
const base=new URL('./vendor/pdfjs/',import.meta.url);
pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
const canvas=$('pdfCanvas'), overlay=$('overlay'), ctx=overlay.getContext('2d'), stage=$('stage');
const format=(n,d=2)=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const currency=n=>Number(n||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
const state={pdf:null,bytes:null,name:'No drawing loaded',page:1,zoom:1,pageSize:null,scales:{},items:[],rates:defaultRates(programSettings),countRates:defaultCountRates(programSettings),tool:'shelf',drag:null,selected:null,nextId:1,rendering:false,dirty:false,sequence:0,renderTask:null,opened:0,previousTool:'shelf'};
let pixelRatio=1;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const currentScale=()=>Number(state.scales[state.page]?.factor||0);
const factors=()=>Object.fromEntries(Object.entries(state.scales).map(([p,s])=>[p,s.factor]));
const setStatus=s=>$('status').textContent=s;
const categoryLabels={shelf:'Shelves',stack:'Stacks',fixed:'42″ Mirror',custom:'Custom',count:'Count each',calibrate:'Calibrate scale',pan:'Pan drawing',select:'Select measurement'};
function initializeCategories(){
 $('categories').innerHTML=Object.entries(TYPES).filter(([id])=>id!=='count').map(([id,t])=>`<article id="category-${id}" class="category" ${id==='legacyMirror'?'hidden':''} style="--category:${t.color}"><div class="category-top"><div class="category-name"><span class="dot"></span>${escape(t.label)}</div><span id="count-${id}" class="category-count">0 items</span></div><div class="quantity"><span id="qty-${id}">0.00</span><small>${t.unit}</small></div><div class="rate-row"><label class="rate-input">$ <input id="rate-${id}" type="number" value="${state.rates[id]}" min="0" step="0.01" aria-label="${escape(t.label)} price per ${t.unit}"> / ${t.unit}</label><span class="subtotal" id="subtotal-${id}">$0.00</span></div></article>`).join('')+'<div id="countCategories" class="count-categories" hidden></div>';
 for(const id of Object.keys(TYPES).filter(k=>k!=='count'))$('rate-'+id).addEventListener('input',e=>{state.rates[id]=Math.max(0,Number(e.target.value)||0);state.dirty=true;updateSummary()});
}
let countCardSignature='';
function updateCountCards(groups){
 const container=$('countCategories'),signature=JSON.stringify(groups.map(g=>[g.key,g.name]));
 container.hidden=!groups.length;
 if(signature!==countCardSignature){
  countCardSignature=signature;
  container.innerHTML=groups.map((g,n)=>`<article class="category" style="--category:${TYPES.count.color}"><div class="category-top"><div class="category-name"><span class="dot"></span>${escape(g.name)}</div></div><div class="quantity"><span id="named-qty-${n}">0</span><small>EA</small></div><div class="rate-row"><label class="rate-input">$ <input id="named-rate-${n}" type="number" value="${g.rate}" min="0" step="0.01" aria-label="${escape(g.name)} price per EA"> / EA</label><span class="subtotal" id="named-subtotal-${n}">$0.00</span></div></article>`).join('');
  groups.forEach((g,n)=>$('named-rate-'+n).addEventListener('input',e=>{
   state.countRates[g.key]=Math.max(0,Number(e.target.value)||0);state.dirty=true;updateSummary()
  }));
  $('countItemNames').innerHTML=groups.map(g=>`<option value="${escape(g.name)}"></option>`).join('');
 }
 groups.forEach((g,n)=>{
  $('named-qty-'+n).textContent=format(g.qty,0);
  $('named-subtotal-'+n).textContent=currency(g.amount);
  const rate=$('named-rate-'+n);if(document.activeElement!==rate)rate.value=g.rate;
 });
}
function updateTool(){
 document.querySelectorAll('.tool[data-tool]').forEach(b=>{b.classList.toggle('selected',b.dataset.tool===state.tool);b.setAttribute('aria-pressed',b.dataset.tool===state.tool?'true':'false')});
 $('toolTitle').textContent=categoryLabels[state.tool];
 $('contextDot').style.background=(state.tool==='stack'?TYPES.shelf.color:TYPES[state.tool]?.color)||'#b87520';
 $('scaleFields').hidden=state.tool!=='calibrate';
 $('stackFields').hidden=state.tool!=='stack';
 $('customFields').hidden=state.tool!=='custom';
 $('countFields').hidden=state.tool!=='count';
 $('cancelPending').hidden=state.tool!=='calibrate';
 let hint='';
 if(!state.pdf)hint='Open a PDF drawing to start.';
 else if(state.tool==='pan')hint='Click and drag to move around the drawing.';
 else if(state.tool==='select')hint='Click a measurement line to select it; press Delete to remove it.';
 else if(state.tool==='calibrate')hint='Enter a known distance, then click and drag along its dimension line.';
 else if(state.tool==='count')hint='Enter an Item name, then click once for each item. Switch names to count another item.';
 else if(!currentScale())hint='Set the drawing scale before measuring. Click Scale.';
 else if(state.tool==='stack')hint='Enter the stack count, then drag one shelf length. Total LF = length × count.';
 else if(state.tool==='shelf')hint='Drag along the shelving length. Hold Shift for diagonal lines.';
 else if(state.tool==='fixed')hint='Drag one mirror width line. Height is automatically 42 inches.';
 else if(state.tool==='custom')hint='Enter a Custom Count, then drag one line. Custom LF = length × Custom Count.';
 $('toolHint').textContent=hint;
 overlay.style.cursor=state.tool==='pan'?'grab':state.tool==='select'?'pointer':'crosshair';
 $('scaleBadge').classList.toggle('uncalibrated',!currentScale());
 $('scaleBadgeText').textContent=currentScale()?'Scale calibrated':'Scale not set';
 $('scaleBadge').title=currentScale()?'Page '+state.page+' has its own calibrated scale. Click to recalibrate.':'Calibrate the current page';
}
function selectTool(tool){if(!categoryLabels[tool])return;if(tool==='calibrate'&&state.tool!=='calibrate')state.previousTool=(state.tool==='stack'||Object.hasOwn(TYPES,state.tool))?state.tool:'shelf';state.tool=tool;state.drag=null;state.selected=null;$('cursorLength').textContent='—';updateTool();draw();updateSummary()}
function updateControls(){
 $('prev').disabled=!state.pdf||state.page<=1;
 $('next').disabled=!state.pdf||state.page>=state.pdf.numPages;
 $('pageNumber').disabled=!state.pdf;
 $('pageNumber').value=state.pdf?state.page:'';
 $('pageNumber').max=state.pdf?.numPages||1;
 $('pageCount').textContent='/ '+(state.pdf?.numPages||0);
 $('zoomLabel').textContent=Math.round(state.zoom*100)+'%';
 ['zoomIn','zoomOut','fit','saveProject'].forEach(id=>$(id).disabled=!state.pdf);
 $('fileName').textContent=state.name;
 $('projectSub').textContent=state.pdf?'PDF processed locally':'Local workspace';
 updateTool();
}
function updateSummary(){
 const f=factors(),all=totals(state.items,f,state.rates,state.countRates);
 for(const [k,t] of Object.entries(TYPES)){
   if(k==='count')continue;
   const row=all[k];if(k==='legacyMirror')$('category-'+k).hidden=!row.count; $('qty-'+k).textContent=format(row.qty,k==='count'?0:2);
   $('count-'+k).textContent=row.count+' '+(row.count===1?'item':'items');
   $('subtotal-'+k).textContent=currency(row.amount);
 }
 updateCountCards(countGroups(state.items,state.rates,state.countRates));
 $('grandTotal').textContent=currency(Object.values(all).reduce((sum,r)=>sum+r.amount,0));
 $('itemCount').textContent=state.items.length+' '+(state.items.length===1?'item':'items');
 const shown=state.items.filter(i=>$('filter').value!=='page'||i.page===state.page);
 $('measurements').innerHTML=shown.length?shown.map(i=>{
  const t=TYPES[i.type],q=quantity(i,f),s=Number(f[i.page]||0);
  const detail=isStack(i)?` · ${i.stackCount}x ${format(feet(i.lines[0],s))} ft`:i.type==='fixed'?` · ${format(feet(i.lines[0],s))} ft × 42″`:i.type==='custom'?` · ${customLineLabel(feet(i.lines[0],s),i.variable,format)}`:i.type==='legacyMirror'?` · ${format(feet(i.lines[0],s))} × ${format(feet(i.lines[1],s))} ft`:'';
  return `<div class="measurement-row${i.id===state.selected?' active':''}" data-id="${i.id}" tabindex="0" role="button" aria-label="Select measurement ${i.id}"><span class="measurement-stripe" style="--category:${t.color}"></span><span class="measurement-info"><strong>${escape(isStack(i)?'Stacks':itemLabel(i))} #${i.id}</strong><small>Page ${i.page}${detail}</small></span><span class="measurement-qty">${format(q,i.type==='count'?0:2)} ${t.unit}</span><button class="delete-item" data-delete="${i.id}" title="Delete measurement ${i.id}" aria-label="Delete measurement ${i.id}">×</button></div>`;
 }).join(''):'<div class="measurement-placeholder">'+(state.items.length?'No measurements on this sheet.':'Your measurements will appear here as you mark up the plan.')+'</div>';
 for(const id of ['csv','print'])$(id).disabled=!state.items.length; $('undo').disabled=!state.items.length; $('clear').disabled=!state.items.length;
}
function drawLine(a,b,color,label='',width=2.5,dashed=false){
 const z=state.zoom,A={x:a.x*z,y:a.y*z},B={x:b.x*z,y:b.y*z};
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
 if(dashed)ctx.setLineDash([6,4]);
 ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();ctx.setLineDash([]);
 for(const p of [A,B]){ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fill()}
 if(label){
  const x=(A.x+B.x)/2,y=(A.y+B.y)/2-13;
  ctx.font='600 12px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(label).width+10;
  const px=Math.max(w/2+2,Math.min(overlay.width/pixelRatio-w/2-2,x));
  const py=Math.max(10,Math.min(overlay.height/pixelRatio-10,y));
  ctx.fillStyle='#fff';ctx.globalAlpha=.94;ctx.fillRect(px-w/2,py-9,w,18);ctx.globalAlpha=1;ctx.fillStyle=color;ctx.fillText(label,px,py);
 }
 ctx.restore();
}
function draw(){
 if(!state.pageSize)return;
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.clearRect(0,0,overlay.width/pixelRatio,overlay.height/pixelRatio);
 const scale=currentScale(),cal=state.scales[state.page];
 if(cal?.line)drawLine(cal.line.a,cal.line.b,'#a46812',format(cal.known)+' ft reference',1.6,true);
 for(const item of state.items.filter(i=>i.page===state.page)){
  const color=TYPES[item.type].color, selected=state.selected===item.id;
  if(item.type==='count'){
   const p=item.point,x=p.x*state.zoom,y=p.y*state.zoom;
   ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=selected?4:2;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();ctx.font='bold 11px system-ui';ctx.fillText(countName(item)+' #'+item.id,x+10,y-9);ctx.restore();
  }else{
   item.lines.forEach((l,n)=>{const len=feet(l,scale),prefix=item.type==='legacyMirror'?(n===0?'W ':'H '):'';let label=item.type==='shelf'?shelfLineLabel(len,item.stackCount,format):item.type==='custom'?customLineLabel(len,item.variable,format):prefix+format(len)+' ft';if(item.type==='fixed')label+=' · '+format(quantity(item,factors()))+' SF';if(item.type==='legacyMirror'&&n===1)label+=' · '+format(quantity(item,factors()))+' SF';drawLine(l.a,l.b,color,label,selected?4.5:2.7);});
  }
 }
 if(state.drag&&state.drag.kind==='measure'){
  const d=state.drag,color=state.tool==='calibrate'?'#a46812':state.tool==='stack'?TYPES.shelf.color:TYPES[state.tool]?.color||'#276cbe';
  drawLine(d.a,d.b,color,scale&&state.tool!=='calibrate'?dragLineLabel(d,distance(d.a,d.b)*scale):'',2.6,true);
 }
}
let wheelTimer=null,wheelTarget=null,wheelAnchor=null;
function cancelWheelZoom(){
 if(wheelTimer!==null)clearTimeout(wheelTimer);
 wheelTimer=null;wheelTarget=null;wheelAnchor=null;
}
function clampZoom(z){return Math.max(.08,Math.min(6,z))}
function captureZoomAnchor(e){
 const r=$('pageWrap').getBoundingClientRect();
 if(r.width<=0||r.height<=0)return null;
 return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)),
  clientX:e.clientX,clientY:e.clientY,page:state.page,pdf:state.pdf};
}
function restoreZoomAnchor(anchor){
 if(!anchor||anchor.page!==state.page||anchor.pdf!==state.pdf)return;
 const r=$('pageWrap').getBoundingClientRect();
 stage.scrollLeft+=r.left+r.width*anchor.x-anchor.clientX;
 stage.scrollTop+=r.top+r.height*anchor.y-anchor.clientY;
}
// Prevent page zoom throughout MHTakeoff. Only the drawing viewport responds.
window.addEventListener('wheel',e=>{
 if(!e.ctrlKey)return;
 if(e.cancelable)e.preventDefault();
 if(!e.composedPath().includes(stage)||!state.pdf||!state.pageSize||state.drag)return;
 if(!Number.isFinite(e.deltaY)||!e.deltaY)return;
 const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;
 const dy=Math.max(-600,Math.min(600,e.deltaY*unit));
 wheelTarget=clampZoom((wheelTarget??state.zoom)*Math.exp(-dy*.0018));
 wheelAnchor=captureZoomAnchor(e);
 if(wheelTimer!==null)return;
 wheelTimer=setTimeout(()=>{
  const target=wheelTarget,anchor=wheelAnchor;
  cancelWheelZoom();
  if(!state.pdf||state.drag||target===null||target===state.zoom)return;
  state.zoom=target;$('zoomLabel').textContent=Math.round(target*100)+'%';
  renderPage({anchor});
 },32);
},{capture:true,passive:false});
async function renderPage({fit=false,anchor=null}={}){
 cancelWheelZoom();
 if(!state.pdf)return;
 const seq=++state.sequence;state.rendering=true;state.drag=null;
 if(state.renderTask){try{state.renderTask.cancel();await state.renderTask.promise}catch{}state.renderTask=null;}
 if(seq!==state.sequence)return;
 try{
  const p=await state.pdf.getPage(state.page);if(seq!==state.sequence)return;
  const v0=p.getViewport({scale:1});
  state.pageSize={width:v0.width,height:v0.height};
  if(fit)state.zoom=Math.max(.08,Math.min(4,(stage.clientWidth-44)/v0.width,(stage.clientHeight-44)/v0.height));
  const viewport=p.getViewport({scale:state.zoom});
  pixelRatio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(14000000/(viewport.width*viewport.height)));
  pixelRatio=Math.max(.25,pixelRatio);
  const w=Math.ceil(viewport.width*pixelRatio),h=Math.ceil(viewport.height*pixelRatio);
  for(const c of [canvas,overlay]){c.width=w;c.height=h;c.style.width=viewport.width+'px';c.style.height=viewport.height+'px'}
  $('pageWrap').style.width=viewport.width+'px';$('pageWrap').style.height=viewport.height+'px';$('pageWrap').hidden=false;$('empty').hidden=true;
  if(!fit)restoreZoomAnchor(anchor);
  const task=p.render({canvasContext:canvas.getContext('2d'),viewport,transform:[pixelRatio,0,0,pixelRatio,0,0]});state.renderTask=task;
  await task.promise;if(seq!==state.sequence)return;
  state.renderTask=null;state.rendering=false;updateControls();draw();updateSummary();
  if(fit){stage.scrollTop=0;stage.scrollLeft=0}
  return true;
 }catch(e){
  if(seq!==state.sequence||e.name==='RenderingCancelledException')return;
  state.rendering=false;setStatus('Unable to render page: '+e.message);console.error(e);
 }
}
function point(e){
 const r=overlay.getBoundingClientRect();return {x:Math.max(0,Math.min(state.pageSize.width,(e.clientX-r.left)/state.zoom)),y:Math.max(0,Math.min(state.pageSize.height,(e.clientY-r.top)/state.zoom))};
}
function hit(p){
 let best=12/state.zoom,result=null;
 for(const i of state.items.filter(i=>i.page===state.page)){
  const d=i.type==='count'?distance(p,i.point):Math.min(...i.lines.map(l=>pointLineDistance(p,l.a,l.b)));
  if(d<=best){best=d;result=i.id}
 }return result;
}
function addItem(item){
 state.items.push({...item,id:state.nextId++,page:state.page});
 state.dirty=true;state.selected=null;draw();updateSummary();
 const i=state.items.at(-1),qty=quantity(i,factors());
 setStatus((isStack(i)?'Stacks ('+i.stackCount+'x '+format(feet(i.lines[0],currentScale()))+' ft)':(i.type==='custom'?'Custom ('+customLineLabel(feet(i.lines[0],currentScale()),i.variable,format)+')':itemLabel(i)))+' added: '+format(qty,i.type==='count'?0:2)+' '+TYPES[i.type].unit);
}
overlay.addEventListener('pointerdown',e=>{
 if(!state.pdf||state.rendering||e.button!==0||!state.pageSize)return;
 e.preventDefault();const p=point(e);
 if(state.tool==='select'){state.selected=hit(p);draw();updateSummary();setStatus(state.selected?'Selected #'+state.selected+'. Press Delete to remove.':'No measurement selected.');return}
 if(state.tool==='count'){
  const input=$('countItemName'),typed=normalizeCountName(input.value);
  if(!validCountName(typed)){setStatus('Enter an Item name before counting.');input.focus();return}
  const match=countGroups(state.items,state.rates,state.countRates).find(g=>g.key===countKey(typed));
  const itemName=match?.name||typed;
  input.value=itemName;addItem({type:'count',itemName,point:p,lines:[]});return;
 }
 if(state.tool==='pan'){state.drag={kind:'pan',clientX:e.clientX,clientY:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};overlay.style.cursor='grabbing'}
 else{
  if(state.tool!=='calibrate'&&!currentScale()){setStatus('Set the scale for this sheet before drawing a measurement.');selectTool('calibrate');return}
  let stackCount,variable;
  if(state.tool==='stack'){
   stackCount=Number($('stackCount').value);
   if(!validStackCount(stackCount)){setStatus('Enter a whole-number Stack Count of 1 or more.');$('stackCount').focus();return}
  }
  if(state.tool==='custom'){
   variable=Number($('customVariable').value);
   if(!validVariable(variable)){setStatus('Enter a positive numeric Custom Count. Decimals are allowed.');$('customVariable').focus();return}
  }
  state.drag={kind:'measure',a:p,b:p,raw:p,shift:e.shiftKey,stackCount,variable};
 }
 overlay.setPointerCapture(e.pointerId);
});
function dragLineLabel(d,len){return validVariable(d.variable)?customLineLabel(len,d.variable,format):shelfLineLabel(len,d.stackCount,format)}
function updateDrag(shift){const d=state.drag;if(d?.kind!=='measure')return;d.shift=shift;d.b=constrained(d.a,d.raw,shift);const len=distance(d.a,d.b)*currentScale();$('cursorLength').textContent=currentScale()&&state.tool!=='calibrate'?dragLineLabel(d,len):'—';draw()}
overlay.addEventListener('pointermove',e=>{
 if(!state.drag)return;
 if(state.drag.kind==='pan'){stage.scrollLeft=state.drag.left-(e.clientX-state.drag.clientX);stage.scrollTop=state.drag.top-(e.clientY-state.drag.clientY);return}
 state.drag.raw=point(e);updateDrag(e.shiftKey);
});
async function applyCalibration(line,known,page){
 const factor=known/distance(line.a,line.b);
 if(state.items.some(i=>i.page===page&&i.type!=='count')){
  const dialog=$('recalibrateDialog');dialog.returnValue='cancel';dialog.showModal();const result=await new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true}));if(result!=='confirm'){draw();return}
 }
 state.scales[page]={factor,known,line};state.dirty=true;
 selectTool(state.previousTool);setStatus('Page '+page+' calibrated to '+format(known)+' ft.');updateSummary();
}
overlay.addEventListener('pointerup',async e=>{
 const d=state.drag;if(!d)return;
 if(d.kind==='pan'){state.drag=null;updateTool();return}
 d.raw=point(e);updateDrag(e.shiftKey);state.drag=null;$('cursorLength').textContent='—';draw();
 if(distance(d.a,d.b)*state.zoom<3)return;
 const line={a:d.a,b:d.b};
 if(state.tool==='calibrate'){
  const ft=Number($('scaleFeet').value),inch=Number($('scaleInches').value),known=ft+inch/12;
  if(!Number.isFinite(known)||known<=0||ft<0||inch<0){setStatus('Enter a positive known distance in feet and inches.');return}
  await applyCalibration(line,known,state.page);return;
 }
 if(state.tool==='custom'){addItem({type:'custom',lines:[line],variable:d.variable});return}
 if(state.tool==='stack'){addItem({type:'shelf',lines:[line],stackCount:d.stackCount});return}
 if(state.tool==='shelf'||state.tool==='fixed')addItem({type:state.tool,lines:[line]});
});
function cancelDrag(){state.drag=null;$('cursorLength').textContent='—';updateTool();draw()}
overlay.addEventListener('pointercancel',cancelDrag);
overlay.addEventListener('lostpointercapture',()=>{if(state.drag)cancelDrag()});
function goPage(n){
 if(!state.pdf)return;n=Math.max(1,Math.min(state.pdf.numPages,Math.trunc(Number(n)||1)));
 if(n===state.page){$('pageNumber').value=n;return}
 state.page=n;state.selected=null;state.drag=null;updateTool();renderPage();setStatus('Page '+n+' · scale is saved separately for each sheet.');
}
function zoomBy(r){if(!state.pdf)return;cancelWheelZoom();state.zoom=clampZoom(state.zoom*r);renderPage()}
function removeItem(id){const i=state.items.findIndex(x=>x.id===id);if(i<0)return;state.items.splice(i,1);state.selected=null;state.dirty=true;updateSummary();draw();setStatus('Measurement #'+id+' removed.')}
function undo(){const i=state.items.at(-1);if(i)removeItem(i.id)}
function allowReplace(){return !state.dirty||confirm('Open another drawing? Unsaved takeoff data will be replaced. Save your project first if needed.')}
async function openPDF(bytes,name,project=null){
 const opening=++state.opened;
 setStatus('Opening '+name+'…');
 try{
  const data=new Uint8Array(bytes);
  const task=pdfjs.getDocument({data:data.slice(),isEvalSupported:false,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',base).href,wasmUrl:new URL('wasm/',base).href,iccUrl:new URL('iccs/',base).href});
  const pdf=await task.promise;if(opening!==state.opened){pdf.destroy();return}
  if(project){validateProject(project,pdf.numPages);project=upgradeProject(project)}
  if(state.renderTask){try{state.renderTask.cancel();await state.renderTask.promise}catch{}state.renderTask=null;}
  state.sequence++;
  const old=state.pdf;
  state.pdf=pdf;state.bytes=data;state.name=name;
  state.page=project?.page||1;state.zoom=1;state.scales=project?.scales||{};state.items=project?.items||[];state.rates=project?{...project.rates}:defaultRates(programSettings);state.countRates=project?Object.assign(Object.create(null),project.countRates||{}):defaultCountRates(programSettings);applyToolDefaults();$('countItemName').value='';state.nextId=Math.max(0,...state.items.map(i=>i.id))+1;state.dirty=false;
  state.selected=null;state.drag=null;
  for(const k of Object.keys(TYPES).filter(k=>k!=='count'))$('rate-'+k).value=state.rates[k];
  if(old)old.destroy().catch(()=>{});
  updateControls();updateSummary();if(await renderPage({fit:true}))setStatus('Drawing loaded. Calibrate each sheet before measuring.');
 }catch(e){console.error(e);setStatus('Could not open drawing: '+e.message)}
}
function applyToolDefaults(){
 $('stackCount').value=String(programSettings.stackCount);
 $('customVariable').value=String(programSettings.customCount);
}
function syncRateInputs(){for(const k of Object.keys(TYPES).filter(k=>k!=='count'))$('rate-'+k).value=state.rates[k]}
function settingsMessage(message,error=false){
 const el=$('settingsMessage');el.textContent=message;el.classList.toggle('error',error);
}
function populateSettingsForm(settings){
 $('settingShelfRate').value=settings.shelvingPricePerLF;
 $('settingMirrorRate').value=settings.mirror42PricePerSF;
 $('settingCustomRate').value=settings.customPricePerLF;
 $('settingStackCount').value=settings.stackCount;
 $('settingCustomVariable').value=settings.customCount;
 $('settingCountPrices').value=JSON.stringify(settings.countItemPrices,null,2);
}
function settingsFormValue(){
 const numeric=id=>{const v=$('setting'+id).value;if(String(v).trim()==='')throw Error('Complete all numeric settings.');return Number(v)};
 return normalizeSettings({
  version:1,shelvingPricePerLF:numeric('ShelfRate'),mirror42PricePerSF:numeric('MirrorRate'),customPricePerLF:numeric('CustomRate'),
  stackCount:numeric('StackCount'),customCount:numeric('CustomVariable'),countItemPrices:JSON.parse($('settingCountPrices').value||'{}')
 });
}
function openSettings(){
 populateSettingsForm(programSettings);
 $('applySettingsToJob').checked=false;$('applySettingsRow').hidden=!state.pdf;
 settingsMessage('');$('settingsDialog').showModal();
}
function saveSettingsFromForm(e){
 e.preventDefault();
 try{
  const next=settingsFormValue();programSettings=next;
  let persisted=true;try{storeSettings(globalThis.localStorage,next)}catch(err){persisted=false}
  applyToolDefaults();
  const applyCurrent=!state.pdf||$('applySettingsToJob').checked;
  if(applyCurrent){
   const baseRates=defaultRates(next);
   if(state.pdf){
    // Don't reprice old custom-mirror SF or overwrite unconfigured named item rates.
    Object.assign(state.rates,{shelf:baseRates.shelf,fixed:baseRates.fixed,custom:baseRates.custom});
    Object.assign(state.countRates,defaultCountRates(next));state.dirty=true;
   }else{
    state.rates=baseRates;state.countRates=defaultCountRates(next);
   }
   syncRateInputs();updateSummary();
  }
  $('settingsDialog').close();
  setStatus(persisted?(applyCurrent&&state.pdf?'Defaults saved and applied to this takeoff.':'Default settings saved on this browser.'):'Settings applied for this session. Browser storage unavailable; download a JSON backup.');
 }catch(err){settingsMessage(err.message,true)}
}
$('openSettings').onclick=openSettings;
$('closeSettings').onclick=$('cancelSettings').onclick=()=>$('settingsDialog').close();
$('settingsForm').addEventListener('submit',saveSettingsFromForm);
$('downloadSettings').onclick=()=>{
 try{
  const data=settingsFormValue();
  download(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),'MHTakeoff-settings.json');
  settingsMessage('Settings JSON downloaded. Keep the file private.');
 }catch(err){settingsMessage(err.message,true)}
};
$('settingsInput').addEventListener('change',async e=>{
 const input=e.currentTarget,file=input.files?.[0];input.value='';
 if(!file)return;
 try{
  if(file.size>1024*1024)throw Error('Settings file is too large.');
  const data=normalizeSettings(JSON.parse(await file.text()));populateSettingsForm(data);
  settingsMessage('Settings loaded. Click Save defaults to use them.');
 }catch(err){settingsMessage('Cannot import settings: '+err.message,true)}
});
function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function basename(){return state.name.replace(/\.pdf$/i,'').replace(/[^\w .-]/g,'_')||'MHTakeoff'}
function csvCell(v){let s=String(v??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCSV(){
 const f=factors(),rows=[['Item','Category','Page','Width/Length (ft)','Height (ft)','Stack Count','Custom Count','Quantity','Unit','Rate (USD)','Total (USD)']];
 for(const i of state.items){const s=f[i.page]||0,q=quantity(i,f),rate=rateForItem(i,state.rates,state.countRates);rows.push([i.id,itemLabel(i),i.page,i.type==='count'?'':feet(i.lines[0],s).toFixed(4),i.type==='fixed'?'3.5':i.type==='legacyMirror'?feet(i.lines[1],s).toFixed(4):'',isStack(i)?i.stackCount:'',i.type==='custom'?i.variable:'',q.toFixed(4),TYPES[i.type].unit,rate.toFixed(2),(q*rate).toFixed(2)])}
 const t=totals(state.items,f,state.rates,state.countRates);rows.push([],['','','','','','','','','','Estimated total',Object.values(t).reduce((sum,r)=>sum+r.amount,0).toFixed(2)]);
 download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),basename()+'-takeoff.csv');
}
function makePrint(){
 const t=totals(state.items,factors(),state.rates,state.countRates);
 const summaryRows=[...Object.entries(TYPES).filter(([k])=>k!=='count'&&(k!=='legacyMirror'||t[k].count)).map(([k,v])=>({name:v.label,unit:v.unit,qty:t[k].qty,rate:state.rates[k],amount:t[k].amount})),...countGroups(state.items,state.rates,state.countRates).map(g=>({...g,unit:'EA'}))];
 $('printReport').innerHTML=`<h1>MHTakeoff — Estimate</h1><p>${escape(state.name)} · ${new Date().toLocaleDateString()}</p><table><thead><tr><th>Category</th><th>Quantity</th><th>Unit price</th><th>Total</th></tr></thead><tbody>${summaryRows.map(v=>`<tr><td>${escape(v.name)}</td><td>${format(v.qty,v.unit==='EA'?0:2)} ${v.unit}</td><td>${currency(v.rate)}</td><td>${currency(v.amount)}</td></tr>`).join('')}</tbody></table><p class="print-total">Estimated total: ${currency(Object.values(t).reduce((sum,r)=>sum+r.amount,0))}</p><h2>Measurement details</h2><table><thead><tr><th>ID</th><th>Page</th><th>Category</th><th>Quantity</th></tr></thead><tbody>${state.items.map(i=>`<tr><td>${i.id}</td><td>${i.page}</td><td>${escape(isStack(i)?'Shelving · '+shelfLineLabel(feet(i.lines[0],factors()[i.page]),i.stackCount,format):i.type==='custom'?'Custom · '+customLineLabel(feet(i.lines[0],factors()[i.page]),i.variable,format):itemLabel(i))}</td><td>${format(quantity(i,factors()),i.type==='count'?0:2)} ${TYPES[i.type].unit}</td></tr>`).join('')}</tbody></table><p>Verify scaled dimensions, product specifications and rates before issuing a quote.</p>`;
 window.print();
}
function asBase64(bytes){let chunks=[];for(let i=0;i<bytes.length;i+=32768)chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));return btoa(chunks.join(''))}
function saveProject(){
 if(!state.bytes)return;
 try{
 const p={version:4,name:state.name,page:state.page,scales:state.scales,items:state.items,rates:state.rates,countRates:state.countRates,pdf:asBase64(state.bytes)};
 download(new Blob([JSON.stringify(p)],{type:'application/json'}),basename()+'.mhtakeoff');
 state.dirty=false;setStatus('Project download started. Keep it private; it includes the original PDF.');
 }catch(e){setStatus('Unable to save project: '+e.message)}
}
function validateProject(p,pages){
 const validPoint=o=>!!o&&Number.isFinite(o.x)&&Number.isFinite(o.y)&&o.x>=0&&o.y>=0;
 const validLine=l=>l&&validPoint(l.a)&&validPoint(l.b)&&distance(l.a,l.b)>0;
 const fail=()=>{throw Error('Invalid project file')};
 if(![1,2,3,4].includes(p.version)||typeof p.name!=='string'||!Number.isInteger(p.page)||p.page<1||p.page>pages||!Array.isArray(p.items)||!p.scales||!p.rates)fail();
 for(const [key,s] of Object.entries(p.scales)){if(!Number.isInteger(+key)||+key<1||+key>pages||!Number.isFinite(s.factor)||s.factor<=0||!validLine(s.line)||!Number.isFinite(s.known)||s.known<=0)fail()}
 for(const k of Object.keys(TYPES)){if(k==='legacyMirror'&&p.version<3)continue;if(!Number.isFinite(p.rates[k])||p.rates[k]<0)fail()}
 if(p.version===4){
  if(!p.countRates||typeof p.countRates!=='object'||Array.isArray(p.countRates))fail();
  for(const [key,rate] of Object.entries(p.countRates)){if(!validCountName(key)||countKey(key)!==key||!Number.isFinite(rate)||rate<0)fail()}
 }
 const ids=new Set();
 for(const i of p.items){
  if(!Number.isInteger(i.id)||i.id<=0||ids.has(i.id)||!Object.hasOwn(TYPES,i.type)||!Number.isInteger(i.page)||i.page<1||i.page>pages)fail();ids.add(i.id);
  if(Object.hasOwn(i,'stackCount')&&(p.version<2||!isStack(i)))fail();
  if(i.type==='legacyMirror'&&p.version<3)fail();
  if(i.type==='custom'&&p.version>=3){if(!validVariable(i.variable))fail()}else if(Object.hasOwn(i,'variable'))fail();
  if(i.type==='count'){if(!validPoint(i.point)||(p.version===4&&!validCountName(i.itemName)))fail()}else if(!p.scales[i.page]||!Array.isArray(i.lines)||i.lines.length!==((i.type==='legacyMirror'||(i.type==='custom'&&p.version<3))?2:1)||!i.lines.every(validLine))fail();
 }
}
$('projectInput').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||!allowReplace())return;
 try{const p=JSON.parse(await file.text());if(![1,2,3,4].includes(p.version)||typeof p.pdf!=='string')throw Error('Not an MHTakeoff project');const bytes=Uint8Array.from(atob(p.pdf),x=>x.charCodeAt(0));await openPDF(bytes,p.name,p)}catch(err){setStatus('Unable to open project: '+err.message)}
});
async function loadPDFFile(file){
 if(!file)return;
 if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf'){
  setStatus('Please drop or select a PDF drawing (.pdf).');return
 }
 if(!allowReplace())return;
 try{
  setStatus('Reading '+file.name+'…');
  await openPDF(await file.arrayBuffer(),file.name);
 }catch(err){console.error(err);setStatus('Could not read PDF: '+err.message)}
}
$('pdfInput').addEventListener('change',e=>{
 const input=e.currentTarget,file=input.files?.[0];input.value='';
 return loadPDFFile(file);
});
let dropDepth=0;
function hasFiles(e){
 const dt=e.dataTransfer;
 return !!dt&&(Array.from(dt.types||[]).includes('Files')||Array.from(dt.items||[]).some(i=>i.kind==='file')||!!dt.files?.length);
}
function resetDrop(){dropDepth=0;stage.classList.remove('drop-active')}
stage.addEventListener('dragenter',e=>{
 if(!hasFiles(e))return;
 e.preventDefault();dropDepth++;stage.classList.add('drop-active');
});
stage.addEventListener('dragover',e=>{
 if(!hasFiles(e))return;
 e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';stage.classList.add('drop-active');
});
stage.addEventListener('dragleave',e=>{
 if(!dropDepth&&!hasFiles(e))return;
 dropDepth=Math.max(0,dropDepth-1);if(!dropDepth)resetDrop();
});
stage.addEventListener('drop',e=>{
 if(!hasFiles(e)){resetDrop();return}
 e.preventDefault();resetDrop();
 const files=e.dataTransfer.files;
 if(!files?.length)return;
 if(files.length!==1){setStatus('Drop one PDF drawing at a time.');return}
 return loadPDFFile(files[0]);
});
// Dropping a desktop file outside the drawing area must not navigate away from the takeoff.
window.addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
window.addEventListener('drop',e=>{if(hasFiles(e))e.preventDefault();resetDrop()});
for(const button of document.querySelectorAll('.tool[data-tool]'))button.addEventListener('click',()=>selectTool(button.dataset.tool));
$('scaleBadge').onclick=()=>selectTool('calibrate');$('cancelPending').onclick=()=>selectTool(state.tool==='calibrate'?state.previousTool:state.tool);
$('prev').onclick=()=>goPage(state.page-1);$('next').onclick=()=>goPage(state.page+1);$('pageNumber').onchange=e=>goPage(e.target.value);
$('zoomIn').onclick=()=>zoomBy(1.25);$('zoomOut').onclick=()=>zoomBy(.8);$('fit').onclick=()=>renderPage({fit:true});
$('undo').onclick=undo;$('filter').onchange=updateSummary;$('csv').onclick=exportCSV;$('print').onclick=makePrint;$('saveProject').onclick=saveProject;
$('clear').onclick=()=>{if(!confirm('Remove all measurements from this takeoff? Your page scales and prices will remain.'))return;state.items=[];state.selected=null;state.dirty=true;updateSummary();updateTool();draw();setStatus('Measurements cleared. Page scales and prices retained.')};
$('measurements').addEventListener('click',e=>{
 const del=e.target.closest('[data-delete]');if(del){removeItem(Number(del.dataset.delete));return}
 const row=e.target.closest('[data-id]');if(!row)return;
 const i=state.items.find(item=>item.id===Number(row.dataset.id));if(!i)return;
 selectTool('select');if(state.page!==i.page){goPage(i.page)}state.selected=i.id;draw();updateSummary();setStatus('Selected measurement #'+i.id+'. Press Delete to remove.');
});
$('measurements').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const row=e.target.closest('[data-id]');if(row&&e.target===row){e.preventDefault();row.click()}}});
window.addEventListener('keydown',e=>{
 if(e.key==='Shift'){updateDrag(true);return}
 if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||$('recalibrateDialog').open||$('settingsDialog').open)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 if(e.key==='Escape'){state.selected=null;cancelDrag();setStatus('Selection cleared.');updateSummary();return}
 if(e.key==='Delete'||e.key==='Backspace'){if(state.selected){e.preventDefault();removeItem(state.selected)}return}
 const keys={v:'pan',c:'calibrate',s:'shelf',t:'stack',m:'fixed',h:'custom',n:'count',a:'select'};
 if(keys[e.key.toLowerCase()])selectTool(keys[e.key.toLowerCase()]);
});
window.addEventListener('keyup',e=>{if(e.key==='Shift')updateDrag(false)});
window.addEventListener('blur',()=>{if(state.drag)cancelDrag()});
window.addEventListener('beforeunload',e=>{if(state.dirty){e.preventDefault();e.returnValue=''}});
initializeCategories();applyToolDefaults();syncRateInputs();updateControls();updateSummary();if(settingsWarning)setStatus(settingsWarning);
