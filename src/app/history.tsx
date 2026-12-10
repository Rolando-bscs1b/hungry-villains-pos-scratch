import { useCallback,useEffect,useState } from 'react';
import { ScrollView,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { Shell } from '../components/Shell';
import { ReceiptCard, receiptFromSale } from '../components/ReceiptCard';
import { Badge,Busy,Button,Card,Empty,Field,Notice,Section,Sheet,theme } from '../components/ui';
import { loadSales,reviewSale } from '../services/api';
import { usePos } from '../store/PosContext';
import type { Sale } from '../types/pos';
import { displayDate,errorText,peso } from '../utils/money';

export default function History(){
  const {height}=useWindowDimensions();
  const pos=usePos();const [sales,setSales]=useState<Sale[]>([]);const [more,setMore]=useState(true);const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [query,setQuery]=useState('');const [filter,setFilter]=useState<'all'|'pending'>('all');const [selected,setSelected]=useState<Sale|null>(null);const [note,setNote]=useState('');const [working,setWorking]=useState(false);
  const refresh=useCallback(async()=>{setLoading(true);try{const page=await loadSales();setSales(page);setMore(page.length===50);setError('');}catch(err){setError(errorText(err));}finally{setLoading(false);}},[]);
  useEffect(()=>{if(pos.profile)void refresh();},[pos.profile,refresh]);
  const next=async()=>{setLoading(true);try{const page=await loadSales(sales.length);setSales(old=>[...old,...page.filter(p=>!old.some(s=>s.id===p.id))]);setMore(page.length===50);}catch(err){setError(errorText(err));}finally{setLoading(false);}};
  const approve=async()=>{if(!selected||!note.trim())return;setWorking(true);try{await reviewSale(selected.id,note);setSelected(null);setNote('');await refresh();}catch(err){setError(errorText(err));}finally{setWorking(false);}};
  const visible=sales.filter(s=>(filter==='all'||s.review_status==='pending')&&`${s.receipt_number} ${s.cashier_name} ${s.payment_method} ${s.sale_items.map(i=>i.product_name).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  return <Shell>
    <Section title="Transaction history" subtitle="Receipt records, payments, and pending manager reviews." action={<Button label="Refresh history" onPress={()=>void refresh()} disabled={loading}/>}/>
    <View style={s.stats}>{[{label:'Recorded (loaded)',value:peso(sales.reduce((sum,s)=>sum+s.total_minor,0))},{label:'Cleared / approved',value:peso(sales.filter(s=>s.review_status!=='pending').reduce((sum,s)=>sum+s.total_minor,0))},{label:'Awaiting review',value:String(sales.filter(s=>s.review_status==='pending').length)}].map(stat=><Card key={stat.label} style={{flexGrow:1,minWidth:170}}><Text style={s.muted}>{stat.label}</Text><Text style={s.metric}>{stat.value}</Text></Card>)}</View>
    {!!pos.queue.length&&<Card><Section title="Device queue" subtitle="These orders are saved locally but not yet confirmed by the database." action={<Button label="Sync now" disabled={pos.busy} onPress={()=>void pos.sync()}/>}/>{pos.queue.map(order=><View key={order.clientId} style={s.row}><View style={{flex:1,gap:5}}><Text style={s.name}>{displayDate(order.reportedAt)} · {order.payment.toUpperCase()}</Text><Text style={s.muted}>{order.lines.map(l=>`${l.quantity} × ${l.product.name} ${l.product.variant}`).join(', ')}</Text>{order.error&&<Text style={{color:theme.danger,fontSize:12}}>{order.error}</Text>}</View><Badge label="Awaiting sync" tone="warning"/><Text style={s.name}>{peso(order.total)}</Text></View>)}</Card>}
    <Notice text={error} danger/>
    <Card><Field label="Search receipts" placeholder="Receipt number, item, cashier or payment" value={query} onChangeText={setQuery}/><View style={{flexDirection:'row',gap:8}}><Button label="All transactions" kind={filter==='all'?'primary':'secondary'} onPress={()=>setFilter('all')}/><Button label="Needs review" kind={filter==='pending'?'primary':'secondary'} onPress={()=>setFilter('pending')}/></View>
      {loading&&!sales.length?<Busy/>:!visible.length?<Empty title="No transactions" description="Completed sales will appear here after synchronization."/>:visible.map(sale=><View key={sale.id} style={s.row}><View style={{flex:1,minWidth:160,gap:5}}><Text style={s.name}>Receipt #{sale.receipt_number}</Text><Text style={s.muted}>{displayDate(sale.recorded_at)} · {sale.cashier_name}</Text><Text style={s.muted}>{sale.sale_items.reduce((sum,i)=>sum+i.quantity,0)} item(s) · {sale.payment_method.toUpperCase()}{sale.offline?' · Offline sync':''}</Text></View><Badge label={sale.review_status==='pending'?'Needs review':sale.review_status==='approved'?'Reviewed':'Completed'} tone={sale.review_status==='pending'?'warning':'success'}/><Text style={s.name}>{peso(sale.total_minor)}</Text><Button label="View" kind="secondary" onPress={()=>{setSelected(sale);setNote('');}}/></View>)}
      {more&&sales.length>0&&<Button label={loading?'Loading…':'Load more'} kind="secondary" disabled={loading} onPress={()=>void next()}/>}
    </Card>
    <Sheet visible={!!selected} title="Receipt" onClose={()=>{if(!working)setSelected(null);}}>
      {selected&&<ScrollView style={{maxHeight:Math.max(160,height*0.72),flexShrink:1}} contentContainerStyle={{gap:12,paddingBottom:8}}>
        <ReceiptCard receipt={receiptFromSale(selected)}/>
        {!!selected.flags.length&&<Notice text={'Review flags: '+selected.flags.join(', ').replace(/_/g,' ')}/>}
        {!!selected.review_note&&<Notice text={'Manager note: '+selected.review_note}/>}
        {selected.review_status==='pending'&&pos.profile?.role==='admin'&&<>
          <Field label="Manager review note" value={note} onChangeText={setNote} placeholder="Explain the verified reconciliation" multiline/>
          <Notice text={error} danger/>
          <Button label={working?'Approving…':'Approve after verification'} disabled={working||!note.trim()||pos.connection!=='online'} onPress={()=>void approve()}/>
        </>}
      </ScrollView>}
    </Sheet>
  </Shell>;
}
const s=StyleSheet.create({stats:{flexDirection:'row',flexWrap:'wrap',gap:10},metric:{fontSize:28,fontWeight:'900',color:theme.ink},muted:{fontSize:13,color:theme.muted,lineHeight:18},name:{fontSize:15,fontWeight:'800',color:theme.ink},row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12,borderBottomColor:theme.border,borderBottomWidth:1,paddingVertical:13},line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10,paddingVertical:4}});
