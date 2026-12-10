import { useCallback,useEffect,useState } from 'react';
import { ScrollView,StyleSheet,Text,View } from 'react-native';
import { Shell } from '../components/Shell';
import { Badge,Busy,Button,Card,Empty,Field,Notice,Section,Sheet,theme } from '../components/ui';
import { loadStaff,saveStaff } from '../services/api';
import { usePos } from '../store/PosContext';
import type { Profile } from '../types/pos';
import { errorText } from '../utils/money';

export default function Staff(){
  const {profile,connection}=usePos();const [staff,setStaff]=useState<Profile[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [form,setForm]=useState<Profile|null>(null);const [saving,setSaving]=useState(false);
  const refresh=useCallback(async()=>{setLoading(true);try{setStaff(await loadStaff());setError('');}catch(err){setError(errorText(err));}finally{setLoading(false);}},[]);
  useEffect(()=>{if(profile?.role==='admin')void refresh();},[profile?.role,refresh]);
  const save=async()=>{if(!form)return;setSaving(true);setError('');try{await saveStaff(form);setForm(null);await refresh();}catch(err){setError(errorText(err));}finally{setSaving(false);}};
  return <Shell admin><Section title="Staff management" subtitle="Assign access to verified Supabase Auth accounts." action={<Button label="+ Add staff profile" disabled={connection!=='online'} onPress={()=>{setError('');setForm({id:'',display_name:'',role:'cashier',is_active:true});}}/>}/>
    <Notice text="First create the staff member in Supabase Authentication → Users. Copy their UID, then add a profile here. Passwords are never stored or displayed in this app."/>
    <Notice text={error} danger/><Card>{loading?<Busy/>:!staff.length?<Empty title="No staff" description="Ask the owner to provision the first administrator."/>:staff.map(p=><View key={p.id} style={s.row}><View style={{flex:1}}><Text style={s.name}>{p.display_name}{p.id===profile?.id?' (you)':''}</Text><Text style={s.detail}>{p.role}</Text></View><Badge label={p.is_active?'Active':'Disabled'} tone={p.is_active?'success':'danger'}/><Button label="Edit" kind="secondary" disabled={p.id===profile?.id||connection!=='online'} onPress={()=>{setForm({...p});setError('');}}/></View>)}</Card>
    <Sheet visible={!!form} title="Staff profile" onClose={()=>{if(!saving)setForm(null);}}>{form&&<ScrollView contentContainerStyle={{gap:12,paddingBottom:6}}><Field label="Supabase Auth user UID" value={form.id} autoCapitalize="none" autoCorrect={false} editable={!staff.some(p=>p.id===form.id)} onChangeText={id=>setForm({...form,id})} placeholder="User UUID"/><Field label="Display name" value={form.display_name} onChangeText={display_name=>setForm({...form,display_name})}/><View style={{flexDirection:'row',gap:8}}><Button label="Cashier" kind={form.role==='cashier'?'primary':'secondary'} onPress={()=>setForm({...form,role:'cashier'})}/><Button label="Admin" kind={form.role==='admin'?'primary':'secondary'} onPress={()=>setForm({...form,role:'admin'})}/></View><Button label={form.is_active?'Active · tap to disable':'Disabled · tap to activate'} kind="secondary" onPress={()=>setForm({...form,is_active:!form.is_active})}/><Notice text={error} danger/><Button label={saving?'Saving…':'Save staff profile'} disabled={saving||!form.display_name.trim()||!/^[0-9a-f-]{36}$/i.test(form.id)||connection!=='online'} onPress={()=>void save()}/></ScrollView>}</Sheet>
  </Shell>;
}
const s=StyleSheet.create({row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,paddingVertical:14,borderBottomWidth:1,borderBottomColor:theme.border},name:{fontSize:16,fontWeight:'800',color:theme.ink},detail:{fontSize:13,color:theme.muted}});
