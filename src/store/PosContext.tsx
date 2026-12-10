import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from 'react';
import { supabase } from '../services/supabase';
import { loadProfile,loadCatalog,sendOrder } from '../services/api';
import { deleteValue,listValues,readValue,writeValue } from '../database/storage';
import type { Cache,Order,Product,Profile,SaleResult } from '../types/pos';
import { errorText } from '../utils/money';

type Connection='connecting'|'online'|'offline';
type PosState={profile:Profile|null;catalog:Product[];queue:Order[];connection:Connection;cacheAt:number;busy:boolean;message:string;signIn:(email:string,password:string)=>Promise<void>;signOut:()=>Promise<void>;refresh:()=>Promise<void>;sync:()=>Promise<void>;complete:(order:Order)=>Promise<{result:SaleResult|null;error?:string}>};
const PosContext=createContext<PosState|null>(null);

export function PosProvider({children}:{children:ReactNode}) {
  const [profile,setProfile]=useState<Profile|null>(null);
  const [catalog,setCatalog]=useState<Product[]>([]);
  const [queue,setQueue]=useState<Order[]>([]);
  const [connection,setConnection]=useState<Connection>('connecting');
  const [cacheAt,setCacheAt]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const owner=useRef<string|null>(null), queueRef=useRef<Order[]>([]), lock=useRef(false);

  const updateQueue=useCallback((id:string,next:Order[])=>{
    if(owner.current===id){queueRef.current=next;setQueue(next);}
  },[]);
  const putOrder=useCallback(async(id:string,order:Order)=>{
    await writeValue(`order:${id}:${order.clientId}`,order);
    updateQueue(id,[...queueRef.current.filter(item=>item.clientId!==order.clientId),order]);
  },[updateQueue]);
  const removeOrder=useCallback(async(id:string,clientId:string)=>{
    await deleteValue(`order:${id}:${clientId}`);
    updateQueue(id,queueRef.current.filter(item=>item.clientId!==clientId));
  },[updateQueue]);

  const refresh=useCallback(async()=>{
    const id=owner.current;if(!id)return;
    try{
      const staff=await loadProfile(id);if(owner.current!==id)return;
      if(!staff?.is_active){await supabase.auth.signOut({scope:'local'});return;}
      setProfile(old=>old?.role===staff.role&&old?.display_name===staff.display_name?old:staff);
      const products=await loadCatalog();if(owner.current!==id)return;
      const cache={products,updatedAt:Date.now()};await writeValue(`catalog:${id}`,cache);
      if(owner.current!==id)return;
      setCatalog(products);setCacheAt(cache.updatedAt);setConnection('online');setMessage('');
    }catch(err){if(owner.current===id){setConnection('offline');setMessage(errorText(err));}}
  },[]);

  const clearSession=useCallback(()=>{
    owner.current=null;queueRef.current=[];setProfile(null);setCatalog([]);setQueue([]);setCacheAt(0);setConnection('connecting');setMessage('');
  },[]);

  const signIn=useCallback(async(email:string,password:string)=>{
    const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;
    try{
      const staff=await loadProfile(data.user.id);
      if(!staff?.is_active)throw new Error('No active staff profile. Ask the administrator to provision your account.');
      const [stored,cache]=await Promise.all([listValues<Order>(`order:${staff.id}:`),readValue<Cache>(`catalog:${staff.id}`)]);
      owner.current=staff.id;queueRef.current=stored??[];setQueue(queueRef.current);setCatalog(cache?.products??[]);setCacheAt(cache?.updatedAt??0);setConnection('connecting');setProfile(staff);await refresh();
    }catch(err){await supabase.auth.signOut({scope:'local'});throw err;}
  },[refresh]);

  const signOut=useCallback(async()=>{
    if(lock.current)throw new Error('Wait for checkout or synchronization to finish.');
    await supabase.auth.signOut({scope:'local'});clearSession();
  },[clearSession]);

  useEffect(()=>{const {data}=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clearSession();});return()=>data.subscription.unsubscribe();},[clearSession]);

  const sendPending=useCallback(async(id:string,order:Order)=>{
    let result:SaleResult;
    try{result=await sendOrder(order);}catch(err){
      const error=errorText(err);
      if(owner.current===id){
        // An existing committed receipt remains on disk even if this metadata update fails.
        try{await putOrder(id,{...order,offline:true,error});}catch{setMessage('Receipt saved earlier; unable to update its sync status.');}
        setMessage(error);
      }
      return {result:null,error};
    }
    if(owner.current===id){
      try{await removeOrder(id,order.clientId);setConnection('online');}
      catch{setMessage('Server recorded the sale. Local cleanup failed; retry will not duplicate it.');}
    }
    return {result};
  },[putOrder,removeOrder]);

  const complete=useCallback(async(order:Order)=>{
    const id=owner.current;if(!id||order.owner!==id||lock.current)throw new Error('Checkout unavailable. Wait and retry.');
    lock.current=true;setBusy(true);
    try{
      // Persist first; a lost network response never loses the order ID or receipt.
      await putOrder(id,order);
      if(order.offline){return {result:null,error:'Offline order saved on this device.'};}
      const outcome=await sendPending(id,order);await refresh();return outcome;
    }finally{lock.current=false;setBusy(false);}
  },[putOrder,refresh,sendPending]);

  const sync=useCallback(async()=>{
    const id=owner.current;if(!id||lock.current)return;
    lock.current=true;setBusy(true);
    try{
      const stored=await listValues<Order>(`order:${id}:`);updateQueue(id,stored);
      for(const order of stored.sort((a,b)=>a.reportedAt.localeCompare(b.reportedAt))){if(owner.current!==id)break;const outcome=await sendPending(id,{...order,offline:true});if(!outcome.result&&/fetch|network|timeout/i.test(outcome.error??''))break;}
      await refresh();
    }catch(err){setMessage(errorText(err));}finally{lock.current=false;setBusy(false);}
  },[refresh,sendPending,updateQueue]);

  useEffect(()=>{if(!profile)return;const timer=setInterval(()=>{if(queueRef.current.length)void sync();else if(!lock.current)void refresh();},30000);return()=>clearInterval(timer);},[profile,refresh,sync]);

  return <PosContext.Provider value={{profile,catalog,queue,connection,cacheAt,busy,message,signIn,signOut,refresh,sync,complete}}>{children}</PosContext.Provider>;
}
export function usePos(){const state=useContext(PosContext);if(!state)throw new Error('POS provider missing');return state;}
