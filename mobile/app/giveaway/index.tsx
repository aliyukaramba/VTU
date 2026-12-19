import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { CheckCircle2 } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { SelectChips } from "@/components/SelectChips";
import { PinModal } from "@/components/PinModal";
import { SkeletonCard } from "@/components/Skeleton";
import { ErrorState } from "@/components/ErrorState";
import { giveawayApi, type GiveawayPreview } from "@/api/giveaway.api";
import { toApiError } from "@/api/errors";
import { useAllDataPlans } from "@/query/hooks";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";

type GiveawayType = "DATA" | "AIRTIME";
type NetworkName = "MTN" | "GLO" | "AIRTEL" | "9MOBILE";

const NETWORK_LABEL: Record<NetworkName, string> = { MTN: "MTN", GLO: "Glo", AIRTEL: "Airtel", "9MOBILE": "9mobile" };

/** One entry per data size. The cheapest price is shown; each network gets its own plan at send time. */
type DataSize = { capacity: string; fromPriceKobo: number; networks: NetworkName[] };

/** Send a data plan or airtime to a list of numbers at once, like the web Giveaway. */
export default function GiveawayScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId?: string }>();
  const groups = useQuery({ queryKey: ["groups"], queryFn: giveawayApi.groups });

  const plans = useAllDataPlans();
  const [type, setType] = useState<GiveawayType>("DATA");
  const [size, setSize] = useState<string | null>(null);
  const [airtimeNaira, setAirtimeNaira] = useState("");
  const [recipientInput, setRecipientInput] = useState("");
  const [groupName, setGroupName] = useState<string | null>(null);
  const [preview, setPreview] = useState<GiveawayPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const sizes = useMemo<DataSize[]>(() => {
    const bySize = new Map<string, DataSize>();
    for (const p of plans.data ?? []) {
      const existing = bySize.get(p.capacity);
      if (!existing) {
        bySize.set(p.capacity, { capacity: p.capacity, fromPriceKobo: p.priceKobo, networks: [p.network as NetworkName] });
      } else {
        existing.fromPriceKobo = Math.min(existing.fromPriceKobo, p.priceKobo);
        if (!existing.networks.includes(p.network as NetworkName)) existing.networks.push(p.network as NetworkName);
      }
    }
    return [...bySize.values()];
  }, [plans.data]);

  const airtimeNairaValue = Number(airtimeNaira) || 0;
  const canReview = type === "DATA" ? !!size : airtimeNairaValue > 0;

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
    if (!canReview) return setError(type === "DATA" ? "Choose a data size." : "Enter an amount per recipient.");
    setBusy(true);
    try {
      setPreview(await giveawayApi.preview(requestBody()));
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  // The server takes the size (or the airtime amount) only and picks each recipient's plan from their network.
  function requestBody(transactionPin?: string) {
    if (type === "DATA") {
      return { type, dataSize: size as string, rawRecipientInput: recipientInput, transactionPin } as const;
    }
    return { type, amountPerRecipientNaira: airtimeNairaValue, rawRecipientInput: recipientInput, transactionPin } as const;
  }

  function goToProgress(giveawayId: string) {
    router.replace({
      pathname: "/giveaway/[id]",
      params: { id: giveawayId, recipients: String(preview?.sendableCount ?? 0), total: String(preview?.totalAmountKobo ?? 0) },
    });
  }

  async function confirm() {
    if (!canReview) return;
    setError(null);
    setBusy(true);
    try {
      const res = await giveawayApi.create(requestBody());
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
    if (!canReview) return;
    setPinBusy(true);
    setPinError(null);
    try {
      const res = await giveawayApi.create(requestBody(pin));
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
            <Text style={[styles.title, { color: colors.text }]}>Send to many numbers at once</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>Choose what to send, then add the numbers. Each recipient gets the same amount.</Text>
          </View>

          {groups.data && groups.data.length > 0 ? (
            <Step title="Saved groups" optional>
              <SelectChips
                label="Saved groups"
                value={null}
                onChange={(id) => loadGroup(id)}
                options={groups.data.map((g) => ({ value: g.id, label: `${g.name} (${g.memberCount})` }))}
              />
            </Step>
          ) : null}

          <Step title="What to send">
            <Segmented<GiveawayType>
              label="Giveaway type"
              value={type}
              onChange={(t) => {
                setType(t);
                setPreview(null);
              }}
              options={[
                { value: "DATA", label: "Data" },
                { value: "AIRTIME", label: "Airtime" },
              ]}
            />
          </Step>

          {type === "AIRTIME" ? (
            <Step title="Amount per recipient">
              <Card style={styles.amountCard}>
                <Text style={[styles.amountPrefix, { color: colors.textMuted }]}>₦</Text>
                <TextInput
                  accessibilityLabel="Amount per recipient in naira"
                  keyboardType="number-pad"
                  value={airtimeNaira}
                  onChangeText={(t) => {
                    setAirtimeNaira(t.replace(/[^0-9]/g, ""));
                    setPreview(null);
                  }}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.amount, { color: colors.text }]}
                />
              </Card>
            </Step>
          ) : (
            <Step title="Data size">
              <Text style={[styles.body, { color: colors.textMuted }]}>
                Each number gets the plan for its own network. Numbers whose network doesn't sell this size are skipped and listed on the next screen.
              </Text>
              {plans.isLoading ? (
                <SkeletonCard lines={3} />
              ) : plans.isError ? (
                <ErrorState error={plans.error} onRetry={() => plans.refetch()} title="Couldn't load plans" />
              ) : sizes.length === 0 ? (
                <Text style={[styles.body, { color: colors.textMuted }]}>No data plans are available right now.</Text>
              ) : (
                <View style={styles.planGrid}>
                  {sizes.map((d) => {
                    const selected = d.capacity === size;
                    return (
                      <Pressable
                        key={d.capacity}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${d.capacity}, from ${formatKobo(d.fromPriceKobo)} each`}
                        onPress={() => {
                          setSize(d.capacity);
                          setPreview(null);
                        }}
                        style={[
                          styles.planCard,
                          { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.primary : colors.border },
                        ]}
                      >
                        <View style={styles.planTop}>
                          <Text style={[styles.planCapacity, { color: colors.text }]}>{d.capacity}</Text>
                          {selected ? <CheckCircle2 size={18} color={colors.primary} /> : null}
                        </View>
                        <Text style={[styles.planPrice, { color: colors.textMuted }]}>from {formatKobo(d.fromPriceKobo)} each</Text>
                        <Text style={[styles.planPrice, { color: colors.textMuted }]}>{d.networks.map((n) => NETWORK_LABEL[n]).join(", ")}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Step>
          )}

          <Step title="Recipients">
            <Card style={styles.recipientCard}>
              {groupName ? <Text style={[styles.groupNote, { color: colors.primary }]}>Loaded from “{groupName}”</Text> : null}
              <TextInput
                accessibilityLabel="Recipients"
                multiline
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
              <View style={[styles.recipientFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.hint, { color: colors.textMuted }]}>Separate numbers with spaces, commas or new lines.</Text>
                <Text style={[styles.hint, { color: colors.text, fontWeight: "700" }]}>{countNumbers(recipientInput)} found</Text>
              </View>
            </Card>
          </Step>

          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <View style={{ marginTop: spacing.md }}>
            <Button title="Review giveaway" onPress={review} loading={busy} />
          </View>
        </>
      ) : (
        <>
          <Card style={{ gap: spacing.xs }}>
            <Text style={[styles.title, { color: colors.text }]}>{preview.sendableCount} recipients will receive</Text>
            {(Object.keys(NETWORK_LABEL) as NetworkName[])
              .filter((n) => preview.networkCounts[n] > 0)
              .map((n) => (
                <Row key={n} label={NETWORK_LABEL[n]} value={String(preview.networkCounts[n])} colors={colors} />
              ))}
            {preview.duplicateCount > 0 ? <Row label="Duplicates removed" value={String(preview.duplicateCount)} colors={colors} /> : null}
          </Card>

          {preview.skipped.length > 0 ? (
            <Card style={{ gap: spacing.xs }}>
              <Text style={[styles.title, { color: colors.danger }]}>{preview.skipped.length} skipped</Text>
              {preview.skipped.map((sk, i) => (
                <View key={`${sk.raw}-${i}`} style={styles.skippedRow}>
                  <Text style={{ color: colors.text, fontSize: fontSize.body, flex: 1 }}>{sk.raw}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: fontSize.caption, flex: 1, textAlign: "right" }}>{sk.reason}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={{ gap: spacing.xs }}>
            <Row label="Total" value={formatKobo(preview.totalAmountKobo)} colors={colors} strong />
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
                disabled={!preview.sufficientFunds || preview.sendableCount === 0}
              />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

/** A numbered section of the form, so the steps read in order. */
function Step({ title, optional, children }: { title: string; optional?: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{title}</Text>
        {optional ? <Text style={[styles.hint, { color: colors.textMuted }]}>Optional</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** Full-width two-option switch, matching the sign-in switch. */
function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} style={[styles.segmented, { backgroundColor: colors.surfaceStrong }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.segmentText, { color: active ? colors.text : colors.textMuted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Counts the numbers pasted into the recipients box (split on spaces, commas or new lines). */
function countNumbers(input: string): number {
  return input.split(/[\s,]+/).filter((n) => n.trim().length > 0).length;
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
  intro: { gap: spacing.xxs, marginBottom: spacing.xs },
  step: { gap: spacing.sm, marginTop: spacing.md },
  stepHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  stepTitle: { fontSize: fontSize.body, fontWeight: "700" },
  segmented: { flexDirection: "row", borderRadius: radius.md, padding: 4 },
  segment: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: spacing.xs + 2, borderRadius: radius.sm },
  segmentText: { fontSize: fontSize.body, fontWeight: "700" },
  amountCard: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  amountPrefix: { fontSize: 28, fontWeight: "700" },
  recipientCard: { padding: 0, overflow: "hidden" },
  groupNote: { fontSize: fontSize.caption, fontWeight: "600", paddingHorizontal: spacing.md, paddingTop: spacing.md },
  recipientFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  hint: { fontSize: fontSize.caption, flexShrink: 1 },
  planTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: fontSize.subtitle, fontWeight: "800" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  planGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  planCard: { width: "48%", borderRadius: radius.md, borderWidth: 1, padding: spacing.md, gap: 4 },
  planCapacity: { fontSize: fontSize.body, fontWeight: "700" },
  planPrice: { fontSize: fontSize.caption, fontWeight: "600" },
  input: { minHeight: 120, fontSize: fontSize.body, lineHeight: 22, padding: spacing.md },
  amount: { flex: 1, fontSize: 28, fontWeight: "700", paddingVertical: spacing.xs },
  error: { fontSize: fontSize.body, lineHeight: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm },
  skippedRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
});
