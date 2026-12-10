import { type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

export const theme = { background:'#f4f1e9', panel:'#ffffff', ink:'#20201e', muted:'#77746b', border:'#e5e0d6', gold:'#ffc85c', orange:'#b64726', success:'#316a47', danger:'#9b302e', dark:'#1d201e' };

export function Button({label,onPress,disabled=false,kind='primary',style}:{label:string;onPress:()=>void;disabled?:boolean;kind?:'primary'|'secondary'|'danger';style?:ViewStyle}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,kind==='primary'?styles.primary:kind==='secondary'?styles.secondary:styles.danger,disabled&&styles.disabled,pressed&&{opacity:0.8},style]}>
    <Text style={[styles.buttonText,kind==='danger'&&{color:'white'}]}>{label}</Text>
  </Pressable>;
}

export function Field({label,...props}:TextInputProps&{label:string}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...props} placeholderTextColor={theme.muted} style={[styles.input,props.style]}/></View>;
}
export function Badge({label,tone='neutral'}:{label:string;tone?:'success'|'warning'|'neutral'|'danger'}) {
  return <View style={[styles.badge,{backgroundColor: tone==='success'?'#e0f1e5':tone==='warning'?'#fff1cd':tone==='danger'?'#f7dfdc':'#edeae4'}]}><Text style={[styles.badgeText,{color:tone==='success'?theme.success:tone==='danger'?theme.danger:tone==='warning'?'#775211':theme.muted}]}>{label}</Text></View>;
}
export function Card({children,style}:{children:ReactNode;style?:ViewStyle}) {return <View style={[styles.card,style]}>{children}</View>;}
export function Notice({text,danger=false}:{text:string;danger?:boolean}) {return text?<View style={[styles.notice,danger&&{backgroundColor:'#f7dfdc'}]}><Text style={{color:danger?theme.danger:theme.ink,lineHeight:20}}>{text}</Text></View>:null;}
export function Section({title,subtitle,action}:{title:string;subtitle:string;action?:ReactNode}) {return <View style={styles.section}><View style={{flex:1,minWidth:180}}><Text style={styles.heading}>{title}</Text><Text style={styles.subheading}>{subtitle}</Text></View>{action}</View>;}
export function Empty({title,description}:{title:string;description:string}) {return <View style={styles.empty}><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.subheading}>{description}</Text></View>;}
export function Busy(){return <ActivityIndicator size="large" color={theme.orange} style={{padding:24}}/>;}
export function Sheet({visible,title,onClose,children}:{visible:boolean;title:string;onClose:()=>void;children:ReactNode}) {return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}><View style={styles.overlay}><View style={styles.sheet}><View style={styles.section}><Text style={[styles.heading,{fontSize:22,flex:1}]}>{title}</Text><Button label="Close" kind="secondary" onPress={onClose}/></View>{children}</View></View></Modal>;}

export const styles=StyleSheet.create({
  card:{backgroundColor:theme.panel,borderColor:theme.border,borderWidth:1,borderRadius:16,padding:18,gap:12},
  button:{borderRadius:10,minHeight:44,paddingHorizontal:15,paddingVertical:11,alignItems:'center',justifyContent:'center'},primary:{backgroundColor:theme.gold},secondary:{backgroundColor:'#edeae4',borderWidth:1,borderColor:theme.border},danger:{backgroundColor:theme.danger},disabled:{opacity:0.45},buttonText:{color:theme.ink,fontWeight:'700',fontSize:14},
  heading:{fontSize:29,fontWeight:'800',color:theme.ink,letterSpacing:-0.6},subheading:{fontSize:14,color:theme.muted,lineHeight:20},section:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12},
  field:{gap:6},label:{fontSize:12,fontWeight:'700',color:theme.ink},input:{minHeight:46,borderColor:theme.border,borderWidth:1,borderRadius:9,paddingHorizontal:12,paddingVertical:10,fontSize:15,backgroundColor:'white',color:theme.ink},
  badge:{paddingHorizontal:10,paddingVertical:6,borderRadius:999,alignSelf:'flex-start'},badgeText:{fontSize:12,fontWeight:'700'},notice:{backgroundColor:'#fff1cd',padding:12,borderRadius:9},
  empty:{paddingVertical:36,paddingHorizontal:10,alignItems:'center',gap:7},emptyTitle:{fontSize:18,fontWeight:'700',color:theme.ink},
  overlay:{flex:1,backgroundColor:'#0008',alignItems:'center',justifyContent:'center',padding:16},sheet:{width:'100%',maxWidth:520,maxHeight:'90%',borderRadius:20,backgroundColor:'white',padding:20,gap:14},
});
