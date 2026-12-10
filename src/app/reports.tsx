import { useState } from 'react';
import { StyleSheet,Text,View } from 'react-native';
import { Shell } from '../components/Shell';
import { Button,Card,Empty,Field,Notice,Section,theme } from '../components/ui';
import { supabase } from '../services/supabase';
import { errorText,peso } from '../utils/money';
type Summary={orders:number;recorded:number;settled:number;pending:number;discounts:number;methods:{payment_method:string;orders:number;total_minor:number}[];days:{day:string;orders:number;total_minor:number}[]};
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);

export default function Reports(){
  const [start,setStart]=useState(today);const [end,setEnd]=useState(today);const [summary,setSummary]=useState<Summary|null>(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const run=async()=>{setBusy(true);setError('');try{const {data,error}=await supabase.rpc('sales_summary',{p_start:start,p_end:end});if(error)throw error;setSummary(data as Summary);}catch(err){setError(errorText(err));}finally{setBusy(false);}};
  return <Shell admin><Section title="Sales reports" subtitle="Server-confirmed totals by posting date, in Philippine time."/>
    <Card><View style={s.row}><View style={{flex:1,minWidth:130}}><Field label="From (YYYY-MM-DD)" value={start} onChangeText={setStart}/></View><View style={{flex:1,minWidth:130}}><Field label="To (YYYY-MM-DD)" value={end} onChangeText={setEnd}/></View><Button label={busy?'Loading…':'Generate report'} disabled={busy||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)} onPress={()=>void run()}/></View><Notice text={error} danger/></Card>
    {!summary?<Card><Empty title="Select a reporting period" description="Generate a report to see official posted sales, payment totals and manager-review amounts."/></Card>:<><View style={s.stats}>{[{name:'Recorded sales',value:peso(summary.recorded)},{name:'Cleared / approved',value:peso(summary.settled)},{name:'Awaiting review',value:peso(summary.pending)},{name:'Orders',value:String(summary.orders)},{name:'Discounts',value:peso(summary.discounts)}].map(v=><Card key={v.name} style={{flexGrow:1,minWidth:160}}><Text style={s.detail}>{v.name}</Text><Text style={s.metric}>{v.value}</Text></Card>)}</View><Card><Section title="Payments" subtitle="Recorded tender by payment method"/>{!summary.methods.length?<Empty title="No sales in this period" description="Choose a different date range."/>:summary.methods.map(item=><View key={item.payment_method} style={s.reportRow}><Text style={s.name}>{item.payment_method.toUpperCase()}</Text><Text style={s.detail}>{item.orders} orders</Text><Text style={s.name}>{peso(item.total_minor)}</Text></View>)}</Card><Card><Section title="Daily totals" subtitle="Includes pending reviews, which are separated above."/>{summary.days.map(day=><View key={day.day} style={s.reportRow}><Text style={s.name}>{day.day}</Text><Text style={s.detail}>{day.orders} orders</Text><Text style={s.name}>{peso(day.total_minor)}</Text></View>)}</Card></>}
  </Shell>;
}
const s=StyleSheet.create({row:{flexDirection:'row',gap:12,alignItems:'flex-end',flexWrap:'wrap'},stats:{flexDirection:'row',flexWrap:'wrap',gap:10},metric:{fontSize:27,fontWeight:'900',color:theme.ink},detail:{fontSize:13,color:theme.muted},name:{fontSize:15,fontWeight:'700',color:theme.ink},reportRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10,paddingVertical:13,borderBottomWidth:1,borderBottomColor:theme.border}});
