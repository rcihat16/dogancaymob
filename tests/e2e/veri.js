// Emülatöre örnek sipariş yaz (kurallar devre dışı, owner)
const fsb='http://127.0.0.1:8085/v1/projects/demo-dm/databases/(default)/documents';
const H={'content-type':'application/json',Authorization:'Bearer owner'};
function deger(v){ if(v===null) return {nullValue:null}; if(v instanceof Date) return {timestampValue:v.toISOString()}; if(typeof v==='number') return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}; if(typeof v==='boolean') return {booleanValue:v};
 if(Array.isArray(v)) return {arrayValue:{values:v.map(deger)}}; if(typeof v==='object') return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,deger(x)]))}}; return {stringValue:String(v)}; }
module.exports.yaz=async(kol,id,obj)=>{ const r=await fetch(`${fsb}/${kol}/${id}`,{method:'PATCH',headers:H,body:JSON.stringify({fields:Object.fromEntries(Object.entries(obj).map(([k,x])=>[k,deger(x)]))})}); if(!r.ok) throw new Error(await r.text()); };
module.exports.iso=(n)=>{let d=new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10);};
