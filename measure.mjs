export const TYPES={
 shelf:{label:'Shelving',unit:'LF',color:'#16816b'},
 fixed:{label:'42″ mirrors',unit:'SF',color:'#276cbe'},
 custom:{label:'Custom',unit:'LF',color:'#9b601f'},
 legacyMirror:{label:'Custom mirrors (old)',unit:'SF',color:'#a35d84'},
 count:{label:'Counted items',unit:'EA',color:'#8254a5'}
};
export function distance(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
export function constrained(a,b,shift){if(shift)return {...b};return Math.abs(b.x-a.x)>=Math.abs(b.y-a.y)?{x:b.x,y:a.y}:{x:a.x,y:b.y}}
export function feet(line,scale){return distance(line.a,line.b)*scale}
export function validStackCount(n){return Number.isSafeInteger(n)&&n>=1}
export function isStack(item){return item.type==='shelf'&&validStackCount(item.stackCount)}
export function validVariable(n){return typeof n==='number'&&Number.isFinite(n)&&n>0}
export function customLineLabel(length,variable,formatLength){return (validVariable(variable)?variable+'x ':'')+formatLength(length)+' ft'}
export function shelfLineLabel(length,stackCount,formatLength){return (validStackCount(stackCount)?stackCount+'x ':'')+formatLength(length)+' ft'}
export function quantity(item,scales){
 if(item.type==='count')return 1;
 const scale=Number(scales[item.page]);if(!(scale>0))return 0;
 const length=feet(item.lines[0],scale);
 if(item.type==='shelf')return length*(isStack(item)?item.stackCount:1);
 if(item.type==='fixed')return length*3.5;
 if(item.type==='custom')return validVariable(item.variable)?length*item.variable:0;
 if(item.type==='legacyMirror')return length*feet(item.lines[1],scale);
 return 0;
}
export function pointLineDistance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
 if(!den)return distance(p,a);
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den));
 return distance(p,{x:a.x+t*dx,y:a.y+t*dy});
}
export function totals(items,scales,rates){
 const result=Object.fromEntries(Object.keys(TYPES).map(k=>[k,{qty:0,count:0,amount:0}]));
 for(const item of items){const row=result[item.type];if(!row)continue;row.count++;row.qty+=quantity(item,scales);}
 for(const k of Object.keys(result))result[k].amount=result[k].qty*Math.max(0,Number(rates[k])||0);
 return result;
}

// Old custom mirrors represented square footage, never reinterpret them as LF.
export function upgradeProject(project){
 if(project.version===3)return project;
 return {...project,version:3,items:project.items.map(i=>i.type==='custom'?{...i,type:'legacyMirror'}:i),
  rates:{...project.rates,legacyMirror:project.rates.custom,custom:0}};
}
