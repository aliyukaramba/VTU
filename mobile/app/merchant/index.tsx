import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { BadgeCheck, Store } from "lucide-react-native";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { TextInput } from "@/components/TextInput";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { merchantApi } from "@/api/merchant.api";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";

const KEY = ["merchant"] as const;
const SALES_KEY = ["merchant-sales"] as const;

/** Apply to become a merchant, see the status, and (once approved) recent merchant data sales. */
export default function MerchantScreen() {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: KEY, queryFn: () => merchantApi.me() });
  const approved = me.data?.data?.status === "APPROVED";
  const sales = useQuery({ queryKey: SALES_KEY, queryFn: () => merchantApi.sales(), enabled: approved });

  const [name, setName] = useState("");
  const [owner, setOwner] = useState("");
  const [address, setAddress] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  const apply = useMutation({
    mutationFn: () => merchantApi.apply({ businessName: name.trim(), ownerName: owner.trim(), shopAddress: address.trim() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  if (me.isLoading) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
      </Screen>
    );
  }
  if (me.isError) {
    return (
      <Screen>
        <ErrorState error={me.error} onRetry={() => me.refetch()} title="Couldn't load your merchant account" />
      </Screen>
    );
  }

  const m = me.data?.data ?? null;

  const submit = () => {
    if (name.trim().length < 2) return setNameError("Enter your business name");
    if (owner.trim().length < 2) return setNameError("Enter the owner's full name");
    if (address.trim().length < 5) return setNameError("Enter your shop address");
    setNameError(null);
    apply.mutate();
  };

  return (
    <Screen refreshing={me.isRefetching} onRefresh={() => me.refetch()}>
      <Card>
        <View style={styles.head}>
          <Store size={22} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>{m ? m.businessName : "Merchant account"}</Text>
        </View>
        {approved ? (
          <View style={[styles.badge, { backgroundColor: colors.successSoft }]}>
            <BadgeCheck size={14} color={colors.success} />
            <Text style={{ color: colors.success, fontSize: fontSize.caption, fontWeight: "700" }}>Approved merchant</Text>
          </View>
        ) : null}

        {m?.status === "APPROVED" ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>
            You're an approved merchant. Data plans cost you {m.dataDiscountPercent ?? 0}% less than the usual price, and some plans have a fixed merchant price.
          </Text>
        ) : m?.status === "PENDING" ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>Your application is under review. We'll let you know once it's approved.</Text>
        ) : m?.status === "SUSPENDED" ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>Your merchant account is paused. Please contact SC Data support for help.</Text>
        ) : m?.status === "REJECTED" ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>We couldn't approve your application. Contact SC Data support if you'd like to talk to us.</Text>
        ) : (
          <>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              Buy data at merchant prices once you're approved. Tell us your business name and we'll review it.
            </Text>
            <TextInput
              accessibilityLabel="Business name"
              placeholder="Business name"
              value={name}
              onChangeText={setName}
              maxLength={80}
              style={{ marginTop: spacing.md }}
            />
            <TextInput
              accessibilityLabel="Owner full name"
              placeholder="Owner full name"
              value={owner}
              onChangeText={setOwner}
              maxLength={80}
              style={{ marginTop: spacing.sm }}
            />
            <TextInput
              accessibilityLabel="Shop address"
              placeholder="Shop address"
              value={address}
              onChangeText={setAddress}
              maxLength={200}
              multiline
              style={{ marginTop: spacing.sm }}
            />
            {nameError ? <Text style={{ color: colors.danger, marginTop: spacing.xs }}>{nameError}</Text> : null}
            {apply.isError ? (
              <Text style={{ color: colors.danger, marginTop: spacing.xs }}>
                {apply.error instanceof Error ? apply.error.message : "Couldn't send your application. Please try again."}
              </Text>
            ) : null}
            <Button title={apply.isPending ? "Sending…" : "Apply to be a merchant"} onPress={submit} loading={apply.isPending} style={{ marginTop: spacing.md }} />
          </>
        )}
      </Card>

      {approved ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={[styles.section, { color: colors.text }]}>Recent merchant sales</Text>
          {sales.isLoading ? <SkeletonCard lines={3} /> : null}
          {sales.data?.data.length === 0 ? <Text style={{ color: colors.textMuted }}>No merchant sales yet.</Text> : null}
          {sales.data?.data.map((s) => (
            <View key={s.id} style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: "600" }}>
                  {s.service.replace("_", " ")}
                  {s.recipient ? ` · ${s.recipient}` : ""}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: fontSize.caption }}>
                  {new Date(s.createdAt).toLocaleString("en-NG")} · {s.status}
                </Text>
              </View>
              <Text style={{ color: colors.text, fontWeight: "700" }}>{formatKobo(s.amountKobo)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  title: { fontSize: fontSize.subtitle, fontWeight: "700", flexShrink: 1 },
  badge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, marginBottom: spacing.sm },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  section: { fontSize: fontSize.subtitle, fontWeight: "700", marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
});
