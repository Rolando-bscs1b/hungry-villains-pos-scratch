import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Notice, theme } from '../components/ui';
import { usePos } from '../store/PosContext';
import { errorText } from '../utils/money';
import { Image } from 'react-native';
export default function Index() {
  const { profile, signIn } = usePos();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (profile) return <Redirect href="/terminal"/>;
  const login = async () => {
    setBusy(true); setError('');
    try { await signIn(email, password); setPassword(''); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };
  return <SafeAreaView style={s.safe}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView contentContainerStyle={s.center} keyboardShouldPersistTaps="handled">
      <View style={s.hero}>
<Image
    source={require('../../assets/images/hungry villains logo.png')}
    style={{ width: 64, height: 64, borderRadius: 12 }}
    resizeMode="contain"/>
        <Text style={s.eyebrow}>HUNGRY VILLAINS</Text><Text style={s.heroTitle}>Good food.\nSmooth service.</Text>
        <Text style={s.heroSub}>Your counter, inventory and sales — together in one place.</Text>
        <View style={s.line}/><Text style={s.foot}>POS SCRATCH · DEVELOPMENT SYSTEM</Text>
      </View>
      <View style={s.form}><Text style={s.title}>Welcome back.</Text><Text style={s.subtitle}>Sign in to your staff account to continue.</Text>
        <Field label="Email address" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false}/>
        <Field label="Password" value={password} onChangeText={setPassword} placeholder="Enter your password" secureTextEntry autoCapitalize="none" onSubmitEditing={()=>void login()}/>
        <Notice text={error} danger/><Button label={busy?'Signing in…':'Sign in'} disabled={busy||!email.trim()||!password} onPress={()=>void login()}/>
        <Text style={s.help}>Staff accounts are provisioned by an administrator. This development build requires an online login before offline transactions can be taken.</Text>
      </View>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:theme.background},center:{flexGrow:1,alignItems:'center',justifyContent:'center',padding:22,gap:0,flexDirection:'row',flexWrap:'wrap'},hero:{backgroundColor:theme.dark,padding:34,minHeight:400,maxWidth:440,width:'100%',justifyContent:'center',gap:18,borderRadius:24},mark:{backgroundColor:theme.gold,width:64,height:64,borderRadius:16,alignItems:'center',justifyContent:'center'},markText:{fontSize:32,fontWeight:'900',color:theme.ink},eyebrow:{color:theme.gold,fontWeight:'800',fontSize:12,letterSpacing:2},heroTitle:{color:'white',fontSize:43,lineHeight:47,fontWeight:'900',letterSpacing:-1.6},heroSub:{color:'#c7c9c2',fontSize:16,lineHeight:24},line:{height:1,backgroundColor:'#ffffff28'},foot:{color:'#c7c9c2',fontSize:11,letterSpacing:1},form:{backgroundColor:'white',borderWidth:1,borderColor:theme.border,borderRadius:24,padding:30,maxWidth:420,width:'100%',gap:16,minHeight:400,justifyContent:'center'},title:{fontSize:33,fontWeight:'900',color:theme.ink,letterSpacing:-1},subtitle:{fontSize:15,color:theme.muted,marginBottom:9},help:{fontSize:12,lineHeight:17,color:theme.muted}});
