import { Stack } from "expo-router";
import { PosProvider } from '../store/PosContext';

export default function RootLayout() {
  return <PosProvider><Stack screenOptions={{headerShown:false}} /></PosProvider>;
}
