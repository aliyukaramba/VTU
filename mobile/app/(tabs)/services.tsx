import { useRouter } from "expo-router";
import { Phone, Wifi, Zap, Tv, Wallet, ReceiptText, Gift, Users, TrendingUp } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { ServiceTile } from "@/components/ServiceTile";
import { View, StyleSheet } from "react-native";
import { Text } from "@/components/Text";
import { useTheme, spacing, fontSize } from "@/theme";

export default function ServicesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Screen topInset>
      <Text style={[styles.title, { color: colors.text }]}>Services</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>Pay for everyday services from your wallet. Prices come from our live price list.</Text>
      <View style={styles.grid}>
        <ServiceTile label="Airtime" description="Top up any network" icon={Phone} tint="sky" onPress={() => router.push("/airtime")} />
        <ServiceTile label="Data" description="Plans with validity" icon={Wifi} tint="blue" onPress={() => router.push("/data")} />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Electricity" description="Prepaid and postpaid meters" icon={Zap} tint="amber" onPress={() => router.push("/electricity")} />
        <ServiceTile label="Cable TV" description="DSTV, GOTV, Startimes" icon={Tv} tint="violet" onPress={() => router.push("/cable-tv")} />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Fund wallet" description="Add money with card or transfer" icon={Wallet} tint="mint" onPress={() => router.push("/wallet")} />
        <ServiceTile label="History" description="Receipts and transactions" icon={ReceiptText} tint="blue" onPress={() => router.push("/(tabs)/transactions")} />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Refer & earn" description="Invite friends, earn SC" icon={Gift} tint="mint" onPress={() => router.push("/referrals")} />
        <ServiceTile label="Send to many" description="Send data to many people" icon={Users} tint="rose" onPress={() => router.push("/giveaway")} />
      </View>
      <View style={[styles.grid, { marginTop: spacing.sm }]}>
        <ServiceTile label="Spending" description="Where your money went" icon={TrendingUp} tint="sky" onPress={() => router.push("/spending")} />
        <View style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "700", letterSpacing: -0.3, marginTop: spacing.md },
  sub: { fontSize: fontSize.body, marginTop: spacing.xs, marginBottom: spacing.lg, lineHeight: 21 },
  grid: { flexDirection: "row", gap: spacing.sm },
});
