import { useCallback,useEffect,useState } from 'react';
import { StyleSheet,Text,View } from 'react-native';
import { Shell } from '../components/Shell';
import { Badge,Busy,Button,Card,Empty,Notice,Section,theme } from '../components/ui';
import { supabase } from '../services/supabase';
import { loadAudit } from '../services/api';
import { usePos } from '../store/PosContext';
import type { AuditEntry } from '../types/pos';
import { displayDate,errorText } from '../utils/money';
type Movement={id:string;delta:number;stock_after:number;reason:string;created_at:string;products:{name:string;variant:string}|null};

export default function Audit(){
  const {profile}=usePos();const [entries,setEntries]=useState<AuditEntry[]>([]);const [movements,setMovements]=useState<Movement[]>([]);const [view,setView]=useState<'audit'|'stock'>('audit');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const refresh=useCallback(async()=>{setBusy(true);try{const [audit,stock]=await Promise.all([loadAudit(),supabase.from('stock_movements').select('id,delta,stock_after,reason,created_at,products(name,variant)').order('created_at',{ascending:false}).limit(100)]);if(stock.error)throw stock.error;setEntries(audit);setMovements(stock.data as unknown as Movement[]);setError('');}catch(err){setError(errorText(err));}finally{setBusy(false);}},[]);
  useEffect(()=>{if(profile?.role==='admin')void refresh();},[profile?.role,refresh]);
  return <Shell admin><Section title="Audit trail" subtitle="Latest 100 actions and inventory changes recorded by the database." action={<Button label="Refresh" onPress={()=>void refresh()} disabled={busy}/>}/><Notice text={error} danger/><View style={{flexDirection:'row',gap:8}}><Button label="System actions" kind={view==='audit'?'primary':'secondary'} onPress={()=>setView('audit')}/><Button label="Stock movements" kind={view==='stock'?'primary':'secondary'} onPress={()=>setView('stock')}/></View><Card>{busy?<Busy/>:view==='audit'?(!entries.length?<Empty title="No actions yet" description="Product updates and checkout events will appear here."/>:entries.map(a=><View key={a.id} style={s.row}><View style={{flex:1}}><Text style={s.name}>{a.action.replace(/_/g,' ')}</Text><Text style={s.detail}>{displayDate(a.created_at)}</Text><Text style={s.detail}>{Object.entries(a.details).map(([k,v])=>`${k.replace(/_/g,' ')}: ${typeof v==='object'?JSON.stringify(v):String(v)}`).join(' · ')}</Text></View><Badge label="Recorded" tone="success"/></View>)):(!movements.length?<Empty title="No stock movements yet" description="Inventory counts and completed sales are recorded here."/>:movements.map(m=><View key={m.id} style={s.row}><View style={{flex:1}}><Text style={s.name}>{m.products?.name??'Product'} {m.products?.variant}</Text><Text style={s.detail}>{displayDate(m.created_at)} · {m.reason}</Text></View><Badge label={`${m.delta>0?'+':''}${m.delta}`} tone={m.delta>=0?'success':'warning'}/><Text style={s.name}>{m.stock_after} left</Text></View>))}</Card></Shell>;
}
const s=StyleSheet.create({row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:13,borderBottomWidth:1,borderBottomColor:theme.border},name:{fontSize:15,fontWeight:'800',color:theme.ink},detail:{fontSize:13,lineHeight:19,color:theme.muted}});
