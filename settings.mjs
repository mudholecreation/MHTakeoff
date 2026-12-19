import {validStackCount,validVariable,validCountName,normalizeCountName,countKey} from './measure.mjs?v=1.7.1';
export const SETTINGS_KEY='MHTakeoff.settings.v1';
export const DEFAULT_SETTINGS=Object.freeze({
 version:1,shelvingPricePerLF:0,mirror42PricePerSF:0,customPricePerLF:0,
 stackCount:5,customCount:1,countItemPrices:Object.freeze({})
});
const priceKeys=['shelvingPricePerLF','mirror42PricePerSF','customPricePerLF'];
const isRecord=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const validRate=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function normalizeSettings(raw={}){
 if(!isRecord(raw)||(Object.hasOwn(raw,'version')&&raw.version!==1))throw Error('Expected a version 1 settings JSON object.');
 // Accept settings saved/exported before the Custom Count rename.
 if(Object.hasOwn(raw,'customVariable')){
  raw={...raw};
  if(!Object.hasOwn(raw,'customCount'))raw.customCount=raw.customVariable;
  delete raw.customVariable;
 }
 const allowed=new Set(Object.keys(DEFAULT_SETTINGS));
 for(const key of Object.keys(raw))if(!allowed.has(key))throw Error('Unknown setting: '+key);
 const result={...DEFAULT_SETTINGS,...raw};
 for(const k of priceKeys)if(!validRate(result[k]))throw Error(k+' must be a non-negative number.');
 if(!validStackCount(result.stackCount))throw Error('stackCount must be a positive whole number.');
 if(!validVariable(result.customCount))throw Error('Custom Count must be a positive number.');
 if(!isRecord(result.countItemPrices))throw Error('countItemPrices must be an object of item names and prices.');
 const itemPrices=Object.create(null),seen=new Set();
 for(const [n,rate] of Object.entries(result.countItemPrices)){
  if(!validCountName(n)||!validRate(rate))throw Error('Each counted item needs a name and a non-negative numeric price.');
  const name=normalizeCountName(n),key=countKey(name);
  if(seen.has(key))throw Error('Duplicate counted item name: '+name);
  seen.add(key);itemPrices[name]=rate;
 }
 return {...result,countItemPrices:itemPrices};
}
export function defaultRates(settings){
 return {shelf:settings.shelvingPricePerLF,fixed:settings.mirror42PricePerSF,custom:settings.customPricePerLF,legacyMirror:0,count:0}
}
export function defaultCountRates(settings){
 return Object.assign(Object.create(null),Object.fromEntries(Object.entries(settings.countItemPrices).map(([name,rate])=>[countKey(name),rate])))
}
export function readStoredSettings(storage){
 const raw=storage?.getItem(SETTINGS_KEY);
 return raw?normalizeSettings(JSON.parse(raw)):normalizeSettings();
}
export function storeSettings(storage,settings){
 if(!storage)throw Error('Browser storage is unavailable.');
 storage.setItem(SETTINGS_KEY,JSON.stringify(normalizeSettings(settings)));
}
