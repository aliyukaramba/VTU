import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { SelectChips } from "@/components/SelectChips";
import { PinModal } from "@/components/PinModal";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { giveawayApi, type GiveawayPreview } from "@/api/giveaway.api";
import { toApiError } from "@/api/errors";
import { useDataPlans } from "@/query/hooks";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { Network } from "@/types/api";

/** Send one data plan to a list of numbers at once (DATA giveaways, like the web). */
export default function GiveawayScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId?: string }>();
  const groups = useQuery({ queryKey: ["groups"], queryFn: giveawayApi.groups });

  const [network, setNetwork] = useState<Network | null>("MTN");
  const plans = useDataPlans(network);
  const [planId, setPlanId] = useState<string | null>(null);
  const [recipientInput, setRecipientInput] = useState("");
  const [groupName, setGroupName] = useState<string | null>(null);
  const [preview, setPreview] = useState<GiveawayPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const plan = plans.data?.find((p) => p.id === planId);

  async function loadGroup(id: string) {
    setError(null);
    try {
      const g = await giveawayApi.group(id);
      setRecipientInput(g.members.map((m) => m.phoneNumber).join("\n"));
      setGroupName(g.name);
      setPreview(null);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  useEffect(() => {
    if (params.groupId) loadGroup(params.groupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.groupId]);

  async function review() {
    setError(null);
    if (!recipientInput.trim()) return setError("Paste at least one recipient number.");
    if (!plan) return setError("Choose a data plan.");
    setBusy(true);
    try {
      setPreview(await giveawayApi.preview({ rawRecipientInput: recipientInput, amountPerRecipientNaira: plan.priceKobo / 100 }));
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  function payload(transactionPin?: string) {
    return {
      network: network as Network,
      serviceProductId: plan?.id ?? "",
      amountPerRecipientNaira: (plan?.priceKobo ?? 0) / 100,
      rawRecipientInput: recipientInput,
      transactionPin,
    };
  }

  function goToProgress(giveawayId: string) {
    router.replace({
      pathname: "/giveaway/[id]",
      params: { id: giveawayId, recipients: String(preview?.validCount ?? 0), total: String(preview?.totalAmountKobo ?? 0) },
    });
  }

  async function confirm() {
    if (!plan || !network) return;
    setError(null);
    setBusy(true);
    try {
      const res = await giveawayApi.create(payload());
      goToProgress(res.giveawayId);
    } catch (err) {
      const e = toApiError(err);
      if (e.status === 428) {
        setPinError(null);
        setPinOpen(true);
      } else {
        setError(e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmWithPin(pin: string) {
    if (!plan || !network) return;
    setPinBusy(true);
    setPinError(null);
    try {
      const res = await giveawayApi.create(payload(pin));
      setPinOpen(false);
      goToProgress(res.giveawayId);
    } catch (err) {
      const e = toApiError(err);
      if (e.status === 401) {
        setPinError(e.message);
      } else {
        setPinOpen(false);
        setError(e.message);
      }
    } finally {
      setPinBusy(false);
    }
  }

  return (
    <Screen>
      <PinModal visible={pinOpen} busy={pinBusy} error={pinError} onCancel={() => setPinOpen(false)} onSubmit={confirmWithPin} />

      {!preview ? (
        <>
          <View style={styles.intro}>
            <Text style={[styles.title, { color: colors.text }]}>Send data to everyone at once</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>Paste numbers separated by spaces, commas or new lines, or load a saved group.</Text>
          </View>

          {groups.data && groups.data.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Saved groups</Text>
              <SelectChips
                label="Saved groups"
                value={null}
                onChange={(id) => loadGroup(id)}
                options={groups.data.map((g) => ({ value: g.id, label: `${g.name} (${g.memberCount})` }))}
              />
            </View>
          ) : null}

          <NetworkPicker
            label="Network"
            value={network}
            onChange={(n) => {
              setNetwork(n);
              setPlanId(null);
              setPreview(null);
            }}
          />

          {plans.isLoading ? (
            <SkeletonCard lines={3} />
          ) : plans.isError ? (
            <ErrorState error={plans.error} onRetry={() => plans.refetch()} title="Couldn't load plans" />
          ) : (
            <View style={styles.planGrid}>
              {(plans.data ?? []).map((p) => {
                const selected = p.id === planId;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setPlanId(p.id)}
                    style={[styles.planCard, { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border, borderWidth: selected ? 2 : 1 }]}
                  >
                    <Text style={[styles.planCapacity, { color: colors.text }]}>{p.capacity}</Text>
                    <Text style={[styles.planPrice, { color: colors.primary }]}>{formatKobo(p.priceKobo)} each</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Card style={{ gap: spacing.xs }}>
            <Text style={[styles.label, { color: colors.textMuted }]}>Recipients</Text>
            {groupName ? <Text style={[styles.body, { color: colors.primary }]}>Loaded from “{groupName}”</Text> : null}
            <TextInput
              accessibilityLabel="Recipients"
              multiline
              numberOfLines={4}
              value={recipientInput}
              onChangeText={(t) => {
                setRecipientInput(t);
                setPreview(null);
              }}
              placeholder={"08012345678, 08123456789\n09012345678"}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text }]}
              textAlignVertical="top"
            />
          </Card>

          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <Button title="Review giveaway" onPress={review} loading={busy} />
        </>
      ) : (
        <>
          <Card style={{ gap: spacing.xs }}>
            <Text style={[styles.title, { color: colors.text }]}>{preview.recipientsFound} recipients found</Text>
            <Row label="Valid" value={String(preview.validCount)} colors={colors} />
            {preview.duplicateCount > 0 ? <Row label="Duplicates removed" value={String(preview.duplicateCount)} colors={colors} /> : null}
            {preview.invalidCount > 0 ? <Row label="Invalid numbers" value={String(preview.invalidCount)} colors={colors} danger /> : null}
          </Card>

          <Card style={{ gap: spacing.xs }}>
            <Row label={`${formatKobo(plan?.priceKobo ?? 0)} × ${preview.validCount}`} value={formatKobo(preview.totalAmountKobo)} colors={colors} strong />
            <Row label="Wallet balance" value={formatKobo(preview.walletBalanceKobo)} colors={colors} />
          </Card>

          {!preview.sufficientFunds ? <Text style={[styles.error, { color: colors.danger }]}>Insufficient wallet balance to cover this giveaway.</Text> : null}
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button title="Edit" variant="secondary" onPress={() => setPreview(null)} />
            </View>
            <View style={{ flex: 2 }}>
              <Button
                title="Confirm & send"
                onPress={confirm}
                loading={busy}
                disabled={!preview.sufficientFunds || preview.validCount === 0}
              />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

function Row({ label, value, colors, strong, danger }: { label: string; value: string; colors: { text: string; textMuted: string; danger: string }; strong?: boolean; danger?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={{ color: colors.textMuted, fontSize: fontSize.body, flex: 1 }}>{label}</Text>
      <Text style={{ color: danger ? colors.danger : colors.text, fontSize: fontSize.body, fontWeight: strong ? "800" : "600" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.xxs },
  title: { fontSize: fontSize.subtitle, fontWeight: "800" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  label: { fontSize: fontSize.caption, fontWeight: "700", letterSpacing: 0.3, textTransform: "uppercase" },
  planGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  planCard: { width: "48%", borderRadius: radius.md, padding: spacing.md, gap: 4 },
  planCapacity: { fontSize: fontSize.body, fontWeight: "700" },
  planPrice: { fontSize: fontSize.caption, fontWeight: "600" },
  input: { minHeight: 96, fontSize: fontSize.body, paddingVertical: spacing.xs },
  error: { fontSize: fontSize.body, lineHeight: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm },
});
