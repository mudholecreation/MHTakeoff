export const TYPES={
 shelf:{label:'Shelving',unit:'LF',color:'#16816b'},
 fixed:{label:'42″ mirrors',unit:'SF',color:'#276cbe'},
 custom:{label:'Custom mirrors',unit:'SF',color:'#9b601f'},
 count:{label:'Counted items',unit:'EA',color:'#8254a5'}
};
export function distance(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
export function constrained(a,b,shift){if(shift)return {...b};return Math.abs(b.x-a.x)>=Math.abs(b.y-a.y)?{x:b.x,y:a.y}:{x:a.x,y:b.y}}
export function feet(line,scale){return distance(line.a,line.b)*scale}
export function validStackCount(n){return Number.isSafeInteger(n)&&n>=1}
export function isStack(item){return item.type==='shelf'&&validStackCount(item.stackCount)}
export function shelfLineLabel(length,stackCount,formatLength){return (validStackCount(stackCount)?stackCount+'x ':'')+formatLength(length)+' ft'}
export function quantity(item,scales){
 if(item.type==='count')return 1;
 const scale=Number(scales[item.page]);if(!(scale>0))return 0;
 const length=feet(item.lines[0],scale);
 return item.type==='shelf'?length*(isStack(item)?item.stackCount:1):item.type==='fixed'?length*3.5:length*feet(item.lines[1],scale);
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
