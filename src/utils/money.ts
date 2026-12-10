export const peso = (cents: number) => `₱${(cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function asMinor(text: string) {
  const value = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return NaN;
  const [whole, decimal = ''] = value.split('.');
  const result = Number(whole) * 100 + Number(decimal.padEnd(2,'0'));
  return Number.isSafeInteger(result) ? result : NaN;
}
export function orderTotals(lines: { product: { price_minor: number }; quantity: number }[], discount: number) {
  const subtotal = lines.reduce((sum,line) => sum + line.product.price_minor*line.quantity, 0);
  const discountMinor = Math.round(subtotal*discount/100);
  return { subtotal, discountMinor, total: subtotal-discountMinor };
}
export const displayDate = (iso: string) => new Date(iso).toLocaleString('en-PH', { dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Manila' });
export function newOrderId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  // Unique idempotency token, never an authentication secret.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=> {const r=Math.floor(Math.random()*16); return (c==='x'?r:(r&3)|8).toString(16);});
}
export const errorText = (err: unknown) => err instanceof Error ? err.message : typeof err === 'object' && err !== null && 'message' in err ? String(err.message) : String(err);
