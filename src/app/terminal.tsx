import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Shell } from '../components/Shell';
import { ReceiptCard, receiptFromOrder } from '../components/ReceiptCard';
import { Badge, Button, Card, Empty, Field, Notice, Section, Sheet, theme } from '../components/ui';
import { usePos } from '../store/PosContext';
import type { CartLine, Order, Payment, Product, SaleResult } from '../types/pos';
import { asMinor, errorText, newOrderId, orderTotals, peso } from '../utils/money';

const payments: {key:Payment;label:string}[] = [{key:'cash',label:'Cash'},{key:'gcash',label:'GCash'},{key:'maya',label:'Maya'},{key:'card',label:'Card'}];

export default function Terminal() {
  const pos=usePos();const {width,height}=useWindowDimensions();const wide=width>=1000;
  const [search,setSearch]=useState('');const [category,setCategory]=useState('All');
  const [lines,setLines]=useState<CartLine[]>([]);const [discount,setDiscount]=useState(0);
  const [payment,setPayment]=useState<Payment>('cash');const [cash,setCash]=useState('');
  const [variants,setVariants]=useState<Product[]>([]);const [confirm,setConfirm]=useState(false);
  const [receipt,setReceipt]=useState<{order:Order;result:SaleResult|null;error?:string;cashierName:string}|null>(null);
  const [error,setError]=useState('');const [working,setWorking]=useState(false);
  const active=pos.catalog.filter(p=>p.active);const categories=['All',...new Set(active.map(p=>p.category))];
  const pending=useMemo(()=>{const result:Record<string,number>={};for(const order of pos.queue)for(const line of order.lines)result[line.product.id]=(result[line.product.id]??0)+line.quantity;return result;},[pos.queue]);
  const filtered=active.filter(p=>(category==='All'||p.category===category)&&`${p.name} ${p.variant} ${p.category}`.toLowerCase().includes(search.toLowerCase()));
  const groups=Object.values(filtered.reduce<Record<string,Product[]>>((acc,p)=>{const key=`${p.name}|${p.category}`;(acc[key]??=[]).push(p);return acc;},{}));
  const totals=orderTotals(lines,discount);const tender=payment==='cash'?asMinor(cash):totals.total;
  const stale=pos.connection!=='online'&&(!pos.cacheAt||Date.now()-pos.cacheAt>72*3600000);
  const valid=!!lines.length&&lines.length<=100&&Number.isSafeInteger(tender)&&tender>=totals.total&&!pos.busy&&!working&&!stale;
  const add=(p:Product)=>{if(lines.length>=100&&!lines.some(l=>l.product.id===p.id)){setError('An order may contain at most 100 distinct menu items.');return;}setLines(current=>{const exists=current.find(l=>l.product.id===p.id);return exists?current.map(l=>l.product.id===p.id?{...l,quantity:Math.min(999,l.quantity+1)}:l):[...current,{product:p,quantity:1}];});setVariants([]);setError('');};
  const quantity=(id:string,delta:number)=>setLines(current=>current.map(l=>l.product.id===id?{...l,quantity:Math.min(999,l.quantity+delta)}:l).filter(l=>l.quantity>0));
  const complete=async()=>{
    if(!valid||!pos.profile)return;
    setWorking(true);setError('');
    const order:Order={clientId:newOrderId(),owner:pos.profile.id,lines,discount,payment,paid:tender,total:totals.total,reportedAt:new Date().toISOString(),offline:pos.connection!=='online'};
    try{const result=await pos.complete(order);setReceipt({order,...result,cashierName:pos.profile.display_name});setLines([]);setDiscount(0);setCash('');setConfirm(false);}
    catch(err){setError(errorText(err));setConfirm(false);}finally{setWorking(false);}
  };
  return <Shell>
    <Section title="Point of sale" subtitle="Choose menu items, confirm tender and save each receipt." action={<Badge label={`${active.length} menu options`}/>}/>
    {stale&&<Notice text="Catalog is too old or hasn't loaded. Reconnect and refresh before accepting new orders." danger/>}
    <View style={{flexDirection:wide?'row':'column',gap:16,alignItems:'flex-start'}}>
      <Card style={{flex:wide?1:undefined,width:wide?undefined:'100%',minWidth:0}}>
        <Field label="Find a product" placeholder="Search burgers, beverages, sides…" value={search} onChangeText={setSearch}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{categories.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,category===c&&s.chipActive]}><Text style={[s.chipText,category===c&&{color:'white'}]}>{c}</Text></Pressable>)}</ScrollView>
        {!groups.length?<Empty title="No products" description={active.length?'Try a different search.':'Add menu items and prices in Inventory first.'}/>:<View style={s.grid}>{groups.map(group=>{
          const p=group[0];const stock=group.reduce((sum,g)=>sum+g.stock-(pending[g.id]??0),0);const min=Math.min(...group.map(g=>g.price_minor));
          return <Pressable key={p.id} onPress={()=>group.length===1?add(p):setVariants(group)} style={({pressed})=>[s.product,{width:wide?'31%':width>520?'47%':'100%'},pressed&&{opacity:0.75}]}>
            <View style={s.productStripe}/><Text style={s.category}>{p.category.toUpperCase()}</Text><Text style={s.productName}>{p.name}</Text>
            <Text style={s.detail}>{group.length>1?`${group.length} sizes / variants`:p.variant||'Standard'}</Text>
            <View style={s.line}><Text style={s.price}>{group.length>1?'From ':''}{peso(min)}</Text><Badge label={`${stock} left`} tone={stock<=0?'danger':stock<=p.low_stock?'warning':'success'}/></View>
            <Text style={s.add}>+ Add to order</Text>
          </Pressable>;
        })}</View>}
      </Card>
      <Card style={{width:wide?365:'100%'}}>
        <Section title="Current order" subtitle={`${lines.reduce((sum,l)=>sum+l.quantity,0)} items`} action={<Button label="Clear" kind="secondary" disabled={!lines.length||working} onPress={()=>{setLines([]);setCash('');setDiscount(0);}}/>}/>
        {!lines.length?<Empty title="Cart is empty" description="Tap a menu item to begin."/>:lines.map(l=>{
          const current=pos.catalog.find(p=>p.id===l.product.id);const remaining=(current?.stock??l.product.stock)-(pending[l.product.id]??0);
          return <View key={l.product.id} style={s.cartRow}><View style={{flex:1,gap:3}}><Text style={s.cartName}>{l.product.name}{l.product.variant?` · ${l.product.variant}`:''}</Text><Text style={s.detail}>{peso(l.product.price_minor)} each</Text>{l.quantity>remaining&&<Text style={{color:theme.danger,fontSize:11}}>Stock conflict — manager review</Text>}</View><Button label="−" kind="secondary" onPress={()=>quantity(l.product.id,-1)}/><Text style={s.cartName}>{l.quantity}</Text><Button label="+" kind="secondary" onPress={()=>quantity(l.product.id,1)}/><Text style={s.cartName}>{peso(l.product.price_minor*l.quantity)}</Text></View>;
        })}
        <Text style={s.label}>DISCOUNT</Text><View style={s.options}>{[0,5,10,15,20].map(d=><Pressable key={d} onPress={()=>setDiscount(d)} style={[s.chip,discount===d&&s.chipActive]}><Text style={[s.chipText,discount===d&&{color:'white'}]}>{d}%</Text></Pressable>)}</View>
        <View style={s.summary}><View style={s.line}><Text style={s.detail}>Subtotal</Text><Text style={s.cartName}>{peso(totals.subtotal)}</Text></View><View style={s.line}><Text style={s.detail}>Discount</Text><Text style={s.cartName}>− {peso(totals.discountMinor)}</Text></View><View style={s.line}><Text style={s.totalLabel}>Total</Text><Text style={s.total}>{peso(totals.total)}</Text></View></View>
        <Text style={s.label}>PAYMENT METHOD</Text><View style={s.options}>{payments.map(p=><Pressable key={p.key} onPress={()=>setPayment(p.key)} style={[s.chip,payment===p.key&&s.chipActive]}><Text style={[s.chipText,payment===p.key&&{color:'white'}]}>{p.label}</Text></Pressable>)}</View>
        {payment==='cash'?<><Field label="Cash received (₱)" value={cash} onChangeText={setCash} placeholder="0.00" keyboardType="decimal-pad"/><View style={s.line}><Text style={s.detail}>Change</Text><Text style={s.price}>{peso(Number.isFinite(tender)?Math.max(0,tender-totals.total):0)}</Text><Button label="Exact" kind="secondary" onPress={()=>setCash((totals.total/100).toFixed(2))}/></View></>:<Text style={s.detail}>Confirm the external {payment} payment separately. This app records it; it does not charge cards or e-wallets.</Text>}
        <Notice text={error} danger/><Button label={working?'Saving receipt…':`Record payment · ${peso(totals.total)}`} disabled={!valid} onPress={()=>setConfirm(true)}/>
      </Card>
    </View>
    <Sheet visible={variants.length>0} title="Choose a size / variant" onClose={()=>setVariants([])}><Text style={s.detail}>{variants[0]?.name}</Text>{variants.map(p=><Button key={p.id} label={`${p.variant||'Standard'} · ${peso(p.price_minor)} · ${p.stock-(pending[p.id]??0)} left`} kind="secondary" onPress={()=>add(p)}/>)}</Sheet>
    <Sheet visible={confirm} title="Confirm payment" onClose={()=>{if(!working)setConfirm(false);}}><Text style={s.total}>{peso(totals.total)}</Text><Text style={s.detail}>Received: {peso(Number.isFinite(tender)?tender:0)} · {payment.toUpperCase()}</Text><Notice text="Confirm only after payment has been received. The receipt will be saved locally before synchronization."/><Button label={working?'Saving…':'Payment received — save order'} disabled={working||!valid} onPress={()=>void complete()}/></Sheet>
    <Sheet visible={!!receipt} title="Receipt" onClose={()=>setReceipt(null)}>
      {receipt&&<>
        <Badge
          label={receipt.result?receipt.result.review_status==='pending'?'Manager review required':'Receipt saved':'Awaiting sync'}
          tone={receipt.result&&receipt.result.review_status!=='pending'?'success':'warning'}
        />
        <ScrollView style={{maxHeight:Math.max(150,height*0.63),flexShrink:1}} contentContainerStyle={{paddingBottom:8,gap:10}}>
          <ReceiptCard receipt={receiptFromOrder(receipt.order,receipt.result,receipt.cashierName)}/>
          {!receipt.result&&<Notice text={'Saved on this device; not yet posted to Supabase. '+(receipt.error??'')}/>}
        </ScrollView>
        <Button label="New order" onPress={()=>setReceipt(null)}/>
      </>}
    </Sheet>
  </Shell>;
}
const s=StyleSheet.create({chip:{borderColor:theme.border,borderWidth:1,borderRadius:10,paddingVertical:9,paddingHorizontal:12,backgroundColor:'white'},chipActive:{backgroundColor:theme.dark,borderColor:theme.dark},chipText:{fontWeight:'700',fontSize:13,color:theme.ink},grid:{flexDirection:'row',flexWrap:'wrap',gap:10},product:{borderWidth:1,borderColor:theme.border,borderRadius:13,padding:13,gap:8,backgroundColor:'#fffdfa',minHeight:143,overflow:'hidden'},productStripe:{height:4,backgroundColor:theme.gold,borderRadius:8},category:{fontSize:10,fontWeight:'800',color:theme.orange,letterSpacing:0.8},productName:{fontSize:18,fontWeight:'800',color:theme.ink},detail:{fontSize:13,color:theme.muted,lineHeight:19},price:{fontSize:16,fontWeight:'800',color:theme.ink},line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:6,flexWrap:'wrap'},add:{fontSize:13,fontWeight:'700',color:theme.orange,marginTop:4},cartRow:{gap:5,flexDirection:'row',alignItems:'center',paddingVertical:11,borderBottomColor:theme.border,borderBottomWidth:1,flexWrap:'wrap'},cartName:{color:theme.ink,fontWeight:'700',fontSize:13},options:{flexDirection:'row',gap:5,flexWrap:'wrap'},label:{fontSize:11,fontWeight:'800',color:theme.muted,letterSpacing:0.9},summary:{gap:10,padding:14,backgroundColor:theme.background,borderRadius:12},totalLabel:{fontSize:18,fontWeight:'800',color:theme.ink},total:{fontWeight:'900',fontSize:28,color:theme.ink}});
