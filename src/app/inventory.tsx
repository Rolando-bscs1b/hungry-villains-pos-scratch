import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Shell } from '../components/Shell';
import { Badge, Button, Card, Empty, Field, Notice, Section, Sheet, theme } from '../components/ui';
import { saveProduct } from '../services/api';
import { usePos } from '../store/PosContext';
import type { Product } from '../types/pos';
import { asMinor,errorText,peso } from '../utils/money';

type Form = { id:string|null; name:string; category:string; variant:string; price:string; stock:string; low:string; active:boolean; updated:string|null };
const emptyForm=():Form=>({id:null,name:'',category:'',variant:'',price:'',stock:'0',low:'5',active:true,updated:null});
const whole=(value:string)=>/^\d+$/.test(value.trim())?Number(value):NaN;

export default function Inventory(){
  const pos=usePos(); const [query,setQuery]=useState('');const [form,setForm]=useState<Form|null>(null);const [saving,setSaving]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  const products=pos.catalog.filter(p=>`${p.name} ${p.category} ${p.variant}`.toLowerCase().includes(query.toLowerCase()));
  const edit=(p:Product)=>{setError('');setForm({id:p.id,name:p.name,category:p.category,variant:p.variant,price:(p.price_minor/100).toFixed(2),stock:String(p.stock),low:String(p.low_stock),active:p.active,updated:p.updated_at});};
  const save=async()=>{
    if(!form)return;setError('');const price=asMinor(form.price),stock=whole(form.stock),low=whole(form.low);
    if(!form.name.trim()||!form.category.trim()||!Number.isSafeInteger(price)||price<0||price>10000000||!Number.isSafeInteger(stock)||stock<0||stock>1000000||!Number.isSafeInteger(low)||low<0||low>1000000){setError('Enter a name, category, valid price, and whole nonnegative stock counts.');return;}
    setSaving(true);try{await saveProduct({id:form.id,name:form.name,category:form.category,variant:form.variant,price_minor:price,stock,low_stock:low,active:form.active,expectedUpdatedAt:form.updated});setNotice('Product saved.');setForm(null);await pos.refresh();}catch(err){setError(errorText(err));}finally{setSaving(false);}
  };
  const update=(key:keyof Form,value:string|boolean)=>setForm(old=>old?{...old,[key]:value}:old);
  return <Shell admin>
    <Section title="Inventory & menu" subtitle="Manage prices, sizes, availability and verified stock counts." action={<Button label="+ Add product" disabled={pos.connection!=='online'} onPress={()=>{setForm(emptyForm());setError('');}}/>}/>
    <View style={s.stats}>{[{label:'Menu options',value:pos.catalog.length},{label:'Active',value:pos.catalog.filter(p=>p.active).length},{label:'Low stock',value:pos.catalog.filter(p=>p.active&&p.stock<=p.low_stock).length},{label:'Negative stock',value:pos.catalog.filter(p=>p.stock<0).length}].map(x=><Card key={x.label} style={{flexGrow:1,minWidth:140}}><Text style={s.muted}>{x.label}</Text><Text style={s.metric}>{x.value}</Text></Card>)}</View>
    <Notice text={notice}/>{pos.connection!=='online'&&<Notice text="Inventory changes require an online connection."/>}
    <Card><Field label="Search inventory" placeholder="Name, category or size…" value={query} onChangeText={setQuery}/><Text style={s.muted}>For size variants (e.g. Iced Coffee), create items with the same name/category and different sizes such as 16 oz and 22 oz. The terminal will group them.</Text>
      {!products.length?<Empty title="Your menu starts here" description="Add your products with your own prices and initial stock."/>:products.map(p=><View key={p.id} style={s.row}><View style={{flex:1,minWidth:160,gap:5}}><Text style={s.name}>{p.name}{p.variant?' · '+p.variant:''}</Text><Text style={s.muted}>{p.category} · {peso(p.price_minor)}</Text></View><Badge label={p.active?'Active':'Inactive'} tone={p.active?'success':'neutral'}/><Badge label={`${p.stock} units`} tone={p.stock<0?'danger':p.stock<=p.low_stock?'warning':'success'}/><Button label="Edit" kind="secondary" disabled={pos.connection!=='online'} onPress={()=>edit(p)}/></View>)}
    </Card>
    <Sheet visible={!!form} title={form?.id?'Edit product':'New product'} onClose={()=>{if(!saving)setForm(null);}}>{form&&<ScrollView style={{flexGrow:0}} contentContainerStyle={{gap:12,paddingBottom:6}}><Field label="Product name" value={form.name} onChangeText={v=>update('name',v)} placeholder="Iced Coffee"/><Field label="Category" value={form.category} onChangeText={v=>update('category',v)} placeholder="Beverages"/><Field label="Size / variant (optional)" value={form.variant} onChangeText={v=>update('variant',v)} placeholder="16 oz"/><Field label="Price (PHP)" value={form.price} onChangeText={v=>update('price',v)} keyboardType="decimal-pad"/><Field label="Verified stock count" value={form.stock} onChangeText={v=>update('stock',v)} keyboardType="number-pad"/><Field label="Low-stock threshold" value={form.low} onChangeText={v=>update('low',v)} keyboardType="number-pad"/><Button label={form.active?'Available · tap to deactivate':'Unavailable · tap to activate'} kind="secondary" onPress={()=>update('active',!form.active)}/><Notice text={error} danger/><Button label={saving?'Saving…':'Save product'} disabled={saving||pos.connection!=='online'} onPress={()=>void save()}/></ScrollView>}</Sheet>
  </Shell>;
}
const s=StyleSheet.create({stats:{flexDirection:'row',gap:10,flexWrap:'wrap'},metric:{fontSize:30,fontWeight:'900',color:theme.ink},name:{fontSize:16,fontWeight:'800',color:theme.ink},muted:{fontSize:13,color:theme.muted,lineHeight:19},row:{flexDirection:'row',gap:10,alignItems:'center',flexWrap:'wrap',borderBottomWidth:1,borderBottomColor:theme.border,paddingVertical:12}});
