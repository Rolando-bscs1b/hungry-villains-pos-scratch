 import { Redirect,router,usePathname,type Href } from 'expo-router';
import { type ReactNode,useState } from 'react';
import { Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePos } from '../store/PosContext';
import { Badge,Button,Notice,theme } from './ui';
import { errorText } from '../utils/money';
import { Image } from 'react-native';
const navigation=[{name:'Terminal',path:'/terminal'},{name:'Sales',path:'/history'},{name:'Inventory',path:'/inventory',admin:true},{name:'Reports',path:'/reports',admin:true},{name:'Staff',path:'/staff',admin:true},{name:'Audit',path:'/audit',admin:true}];
export function Shell({children,admin=false}:{children:ReactNode;admin?:boolean}){
  const state=usePos();const current=usePathname();const [error,setError]=useState('');
  if(!state.profile)return <Redirect href="/"/>;
  if(admin&&state.profile.role!=='admin')return <Redirect href="/terminal"/>;
  const leave=async()=>{try{await state.signOut();router.replace('/');}catch(err){setError(errorText(err));}};
  return <SafeAreaView style={s.safe} edges={['top','bottom']}>

    <View style={s.top}><View style={s.brand}>
      <Image
  source={require('../../assets/images/hungry villains logo.png')}
  style={{ width: 50, height: 50, borderRadius: 10 }}
  resizeMode="contain"
/>
      
      <View><Text style={s.name}>HUNGRY VILLAINS</Text>
    
    
    
    <Text style={s.caption}>POINT OF SALE · DEV</Text></View></View><View style={s.account}><Badge label={state.connection==='online'?'ONLINE':state.connection==='offline'?'OFFLINE':'CONNECTING'} tone={state.connection==='online'?'success':'warning'}/><Text style={s.user}>{state.profile.display_name} · {state.profile.role}</Text><Button label="Sign out" kind="secondary" disabled={state.busy} onPress={()=>void leave()}/></View></View>
    <View style={s.nav}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.navContent}>{navigation.filter(n=>!n.admin||state.profile?.role==='admin').map(n=><Pressable accessibilityRole="tab" key={n.path} onPress={()=>router.replace(n.path as Href)} style={[s.navItem,current===n.path&&s.active]}><Text style={[s.navText,current===n.path&&s.activeText]}>{n.name}</Text></Pressable>)}</ScrollView><Button label={state.busy?'Working…':state.queue.length?`Sync ${state.queue.length}`:'Refresh'} kind="secondary" disabled={state.busy} onPress={()=>void state.sync()}/></View>
    {!!state.queue.length&&<View style={s.banner}><Text style={s.bannerText}>{state.queue.length} locally saved order{state.queue.length===1?'':'s'} awaiting sync. Reconnect and keep this device's data.</Text></View>}
    {!!error&&<Notice text={error} danger/>}
    <ScrollView style={{flex:1}} contentContainerStyle={s.content}>{children}</ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:theme.background},top:{backgroundColor:theme.dark,paddingHorizontal:20,paddingVertical:15,flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:13},brand:{flexDirection:'row',gap:11,alignItems:'center'},mark:{backgroundColor:theme.gold,borderRadius:10,padding:11},markText:{fontSize:20,fontWeight:'900',color:theme.dark},name:{fontSize:18,fontWeight:'900',letterSpacing:0.3,color:'white'},caption:{color:'#c4c8be',fontSize:10,letterSpacing:1.6,fontWeight:'600'},account:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'},user:{color:'white',fontSize:12},nav:{backgroundColor:'white',borderBottomWidth:1,borderBottomColor:theme.border,flexDirection:'row',alignItems:'center',paddingHorizontal:15,paddingVertical:9,gap:8},navContent:{gap:4,alignItems:'center'},navItem:{paddingVertical:10,paddingHorizontal:14,borderRadius:9},navText:{fontWeight:'700',color:theme.muted},active:{backgroundColor:theme.dark},activeText:{color:'white'},banner:{padding:9,backgroundColor:'#fff1cd'},bannerText:{color:'#775211',fontSize:12,textAlign:'center'},content:{padding:18,gap:17,maxWidth:1550,width:'100%',alignSelf:'center',paddingBottom:40}});
