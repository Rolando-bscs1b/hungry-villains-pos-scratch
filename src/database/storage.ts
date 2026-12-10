// Web: catalog snapshots and pending receipts only (no credentials or tokens).
export async function readValue<T>(key: string): Promise<T|null> {
  if (typeof localStorage === 'undefined') return null;
  const value = localStorage.getItem(`hv-pos-v1:${key}`);
  return value ? JSON.parse(value) as T : null;
}
export async function writeValue<T>(key: string,value: T): Promise<void> {
  if (typeof localStorage === 'undefined') throw new Error('Browser storage is unavailable. Enable storage before accepting payment.');
  localStorage.setItem(`hv-pos-v1:${key}`,JSON.stringify(value));
}
export async function deleteValue(key:string) {
  if(typeof localStorage==='undefined') throw new Error('Browser storage unavailable');
  localStorage.removeItem(`hv-pos-v1:${key}`);
}
export async function listValues<T>(prefix:string):Promise<T[]> {
  if(typeof localStorage==='undefined')return [];
  const result:T[]=[];const fullPrefix=`hv-pos-v1:${prefix}`;
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(key?.startsWith(fullPrefix)){const value=localStorage.getItem(key);if(value)result.push(JSON.parse(value) as T);}
  }
  return result;
}
