import { Tabs } from "expo-router";
import { Home, LayoutGrid, ReceiptText, UserCircle } from "lucide-react-native";
import { CapsuleTabBar } from "@/components/CapsuleTabBar";

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <CapsuleTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tabs.Screen name="services" options={{ title: "Services", tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} /> }} />
      <Tabs.Screen name="transactions" options={{ title: "History", tabBarIcon: ({ color, size }) => <ReceiptText color={color} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <UserCircle color={color} size={size} /> }} />
    </Tabs>
  );
}
