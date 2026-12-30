// Minimal read-only Office Open XML importer; no third-party code or network.
const LIMIT=16*1024*1024;
const decoder=new TextDecoder('utf-8',{fatal:true});
async function unzip(buffer){
  if(buffer.byteLength>LIMIT)throw Error('Workbook exceeds 16 MB');
  const v=new DataView(buffer), bytes=new Uint8Array(buffer);let e=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){e=i;break}
  if(e<0)throw Error('Invalid or unsupported XLSX archive');
  const count=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const map=new Map();
  if(count>2000)throw Error('Too many workbook entries');
  for(let i=0;i<count;i++){
    if(p+46>bytes.length||v.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory');
    const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),compressed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),n=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
    const name=decoder.decode(bytes.slice(p+46,p+46+n));p+=46+n+x+c;
    if(flags&1)throw Error('Encrypted workbooks are unsupported');
    if(map.has(name))throw Error('Duplicate ZIP entry');
    map.set(name,{method,compressed,size,off});
  }
  let total=0;return async name=>{
    const z=map.get(name);if(!z)return null;if(z.size>LIMIT||total+z.size>LIMIT)throw Error('Workbook expands beyond 16 MB');
    if(z.off+30>bytes.length||v.getUint32(z.off,true)!==0x04034b50)throw Error('Invalid workbook ZIP entry');
    const start=z.off+30+v.getUint16(z.off+26,true)+v.getUint16(z.off+28,true);
    if(start+z.compressed>bytes.length)throw Error('Truncated ZIP entry');
    const raw=bytes.slice(start,start+z.compressed);let data;
    if(z.method===0)data=raw;else if(z.method===8){const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let len=0;while(true){const r=await reader.read();if(r.done)break;len+=r.value.byteLength;if(len>z.size||len>LIMIT){await reader.cancel();throw Error('Unexpected archive expansion')}chunks.push(r.value)}data=new Uint8Array(await new Blob(chunks).arrayBuffer())}
    else throw Error('Unsupported ZIP compression');
    if(data.byteLength!==z.size)throw Error('ZIP entry size mismatch');total+=data.byteLength;return decoder.decode(data)
  }
}
const elements=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag));
const xml=(s)=>{if(!s)throw Error('Missing workbook XML');if(/<!DOCTYPE/i.test(s))throw Error('DOCTYPE is unsupported');const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('Invalid workbook XML');return d};
const texts=node=>elements(node,'t').map(x=>x.textContent).join('');
function col(ref){const s=ref.match(/^[A-Z]+/i)?.[0];if(!s)throw Error('Invalid spreadsheet cell reference');let n=0;for(const c of s.toUpperCase())n=n*26+c.charCodeAt(0)-64;if(n>256)throw Error('Only first 256 columns supported');return n-1}
function normalize(target){const path=target.startsWith('/')?target.slice(1):'xl/'+target;const parts=[];for(const p of path.split('/')){if(p==='..')parts.pop();else if(p&&p!=='.')parts.push(p)}return parts.join('/')}
export async function readXLSX(buffer){
  const get=await unzip(buffer),work=xml(await get('xl/workbook.xml')),rels=xml(await get('xl/_rels/workbook.xml.rels'));
  const sheets=elements(work,'sheet');if(!sheets.length)throw Error('Workbook has no worksheets');
  const s=sheets[0],id=s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||s.getAttribute('r:id');
  const target=elements(rels,'Relationship').find(x=>x.getAttribute('Id')===id)?.getAttribute('Target');if(!target)throw Error('First worksheet not found');
  const sharedText=await get('xl/sharedStrings.xml'),shared=sharedText?elements(xml(sharedText),'si').map(texts):[];
  const sheet=xml(await get(normalize(target)));const result=[];
  for(const row of elements(sheet,'row')){
    const r=[];for(const cell of elements(row,'c')){
      const i=col(cell.getAttribute('r')||''),t=cell.getAttribute('t'),v=elements(cell,'v')[0]?.textContent??'';
      if(elements(cell,'f').length)throw Error('Formula cells unsupported; paste values into a separate sheet before saving');
      if(t==='e')throw Error('Spreadsheet contains an error cell');
      if(t==='s'){if(!/^\d+$/.test(v)||Number(v)>=shared.length)throw Error('Invalid shared string');r[i]=shared[Number(v)]}
      else r[i]=t==='inlineStr'?texts(cell):v;
    }if(r.some(x=>String(x??'').trim()))result.push(Array.from(r,x=>x??''));if(result.length>20001)throw Error('Maximum 20,000 rows');
  }
  return result;
}
