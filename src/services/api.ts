import { supabase } from './supabase';
import type { AuditEntry,Order,Product,Profile,Sale,SaleResult } from '../types/pos';
export async function loadProfile(id:string) {
  const {data,error}=await supabase.from('profiles').select('id,display_name,role,is_active').eq('id',id).maybeSingle(); if(error) throw error; return data as Profile|null;
}
export async function loadCatalog() {
  const all:Product[]=[];
  for(let start=0;;start+=500) {
    const {data,error}=await supabase.from('products').select('*').order('name').order('id').range(start,start+499);
    if(error) throw error; all.push(...data as Product[]); if(data.length<500) return all;
  }
}
export async function sendOrder(order:Order):Promise<SaleResult> {
  const {data,error}=await supabase.rpc('checkout_sale',{p_client_id:order.clientId,p_lines:order.lines.map(({product,quantity})=>({product_id:product.id,price_quote:product.price_quote,quantity})),p_discount:order.discount,p_payment:order.payment,p_paid:order.paid,p_offline:order.offline,p_reported_at:order.reportedAt});
  if(error) throw error; return data as SaleResult;
}
export async function saveProduct(p:{id:string|null;name:string;category:string;variant:string;price_minor:number;stock:number;low_stock:number;active:boolean;expectedUpdatedAt:string|null}) {
  const {error}=await supabase.rpc('save_product',{p_id:p.id,p_name:p.name,p_category:p.category,p_variant:p.variant,p_price:p.price_minor,p_stock:p.stock,p_low_stock:p.low_stock,p_active:p.active,p_expected_updated_at:p.expectedUpdatedAt}); if(error) throw error;
}
export async function loadSales(offset=0) {
  const {data,error}=await supabase.from('sales').select('*,sale_items(*)').order('recorded_at',{ascending:false}).range(offset,offset+49); if(error) throw error; return data as Sale[];
}
export async function reviewSale(id:string,note:string) {const {error}=await supabase.rpc('review_sale',{p_id:id,p_note:note}); if(error) throw error;}
export async function loadStaff() {const {data,error}=await supabase.rpc('list_staff'); if(error) throw error; return data as Profile[];}
export async function saveStaff(p:Profile) {const {error}=await supabase.rpc('save_staff',{p_id:p.id,p_name:p.display_name,p_role:p.role,p_active:p.is_active}); if(error) throw error;}
export async function loadAudit() {const {data,error}=await supabase.from('audit_log').select('id,action,created_at,details').order('created_at',{ascending:false}).limit(100); if(error) throw error; return data as AuditEntry[];}
