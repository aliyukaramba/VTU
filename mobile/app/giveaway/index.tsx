import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { TextInput } from "@/components/TextInput";
import { Text } from "@/components/Text";
import { CheckCircle2 } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { NetworkPicker } from "@/components/NetworkPicker";
import { SelectChips } from "@/components/SelectChips";
import { PinModal } from "@/components/PinModal";
import { PlanSheet } from "@/components/PlanSheet";
import { giveawayApi, type GiveawayPreview } from "@/api/giveaway.api";
import { toApiError } from "@/api/errors";
import { useDataPlans } from "@/query/hooks";
import { formatKobo } from "@/utils/money";
import { useTheme, spacing, fontSize, radius } from "@/theme";
import type { Network } from "@/types/api";

type GiveawayType = "DATA" | "AIRTIME";

/** One key per review. Confirm and PIN retries reuse it, so the server can't create the Giveaway twice. */
function newIdempotencyKey(): string {
  const part = () => Math.random().toString(36).slice(2, 12);
  return `g-${Date.now().toString(36)}-${part()}${part()}`;
}

/** Send a data plan or airtime to a list of numbers at once, like the web Giveaway. */
export default function GiveawayScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ groupId?: string }>();
  const groups = useQuery({ queryKey: ["groups"], queryFn: giveawayApi.groups });

  const [network, setNetwork] = useState<Network | null>("MTN");
  const plans = useDataPlans(network);
  const [type, setType] = useState<GiveawayType>("DATA");
  const [planId, setPlanId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Once the sheet has slid up for the current numbers, it stays closed until the numbers are cleared or the network changes.
  const [sheetShown, setSheetShown] = useState(false);
  const [airtimeNaira, setAirtimeNaira] = useState("");
  const [recipientInput, setRecipientInput] = useState("");
  const [groupName, setGroupName] = useState<string | null>(null);
  const [preview, setPreview] = useState<GiveawayPreview | null>(null);
  const [idemKey, setIdemKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const plan = plans.data?.find((p) => p.id === planId);
  // The plan or amount step only appears once at least one number is entered (or a group is loaded).
  const hasRecipients = !!groupName || countNumbers(recipientInput) > 0;
  // What each recipient receives: a plan's price for data, the typed amount for airtime.
  const unitNaira = type === "DATA" ? (plan?.priceKobo ?? 0) / 100 : Number(airtimeNaira) || 0;
  const unitKobo = Math.round(unitNaira * 100);
  const canReview = type === "DATA" ? !!plan : unitNaira > 0;
  const validCount = countValidNumbers(recipientInput);

  // Like Buy data: once valid numbers are typed and no plan is chosen, the plans slide up (after a short pause, so it does not jump mid-typing).
  useEffect(() => {
    if (validCount === 0) setSheetShown(false);
    if (type !== "DATA" || planId || validCount === 0 || sheetShown) return;
    const t = setTimeout(() => {
      setSheetShown(true);
      setSheetOpen(true);
    }, 800);
    return () => clearTimeout(t);
  }, [recipientInput, type, planId, validCount, sheetShown]);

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
    if (!canReview) return setError(type === "DATA" ? "Choose a data plan." : "Enter an amount per recipient.");
    setBusy(true);
    setIdemKey(newIdempotencyKey());
    try {
      setPreview(await giveawayApi.preview({ rawRecipientInput: recipientInput, amountPerRecipientNaira: unitNaira }));
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  function payload(transactionPin?: string) {
    return {
      type,
      network: network as Network,
      serviceProductId: type === "DATA" ? plan?.id : undefined,
      amountPerRecipientNaira: unitNaira,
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
    if (!canReview || !network || !idemKey) return;
    setError(null);
    setBusy(true);
    try {
      const res = await giveawayApi.create(payload(), idemKey);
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
    if (!canReview || !network || !idemKey) return;
    setPinBusy(true);
    setPinError(null);
    try {
      const res = await giveawayApi.create(payload(pin), idemKey);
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
                setSheetOpen(false);
                setPreview(null);
              }}
              options={[
                { value: "DATA", label: "Data" },
                { value: "AIRTIME", label: "Airtime" },
              ]}
            />
          </Step>

          <Step title="Network">
            <NetworkPicker
              label="Network"
              value={network}
              onChange={(n) => {
                setNetwork(n);
                setPlanId(null);
                setSheetShown(false);
                setPreview(null);
              }}
            />
          </Step>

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

          {hasRecipients ? (
            <>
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
              <Step title="Data plan">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={plan ? `Change plan. Selected: ${plan.name}, ${plan.validity}` : "Choose a plan"}
                  onPress={() => setSheetOpen(true)}
                  style={[styles.plan, { backgroundColor: colors.surface, borderColor: plan ? colors.primary : colors.border, borderWidth: plan ? 2 : 1 }]}
                >
                  <View style={{ flex: 1, gap: spacing.xxs }}>
                    <Text style={[styles.planName, { color: colors.text }]}>{plan ? plan.name : "Choose a plan"}</Text>
                    <Text style={[styles.planSub, { color: colors.textMuted }]}>
                      {plan ? [plan.capacity, plan.validity].filter(Boolean).join(" · ") : "Tap to see plans for this network"}
                    </Text>
                  </View>
                  {plan ? <Text style={[styles.price, { color: colors.primary }]}>{formatKobo(plan.priceKobo)} each</Text> : null}
                  {plan ? <CheckCircle2 size={20} color={colors.primary} /> : null}
                </Pressable>
                <PlanSheet
                  visible={sheetOpen}
                  onClose={() => setSheetOpen(false)}
                  network={network}
                  plans={plans}
                  selectedId={planId ?? ""}
                  onSelect={(id) => {
                    setPlanId(id);
                    setPreview(null);
                  }}
                />
              </Step>
            )}
            </>
          ) : null}


          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger, marginTop: spacing.md }]}>{error}</Text> : null}
          <View style={{ marginTop: spacing.md }}>
            <Button title="Review giveaway" onPress={review} loading={busy} />
          </View>
        </>
      ) : (
        <>
          <Card style={{ gap: spacing.xs }}>
            <Text style={[styles.title, { color: colors.text }]}>{preview.recipientsFound} recipients found</Text>
            <Row label="Valid" value={String(preview.validCount)} colors={colors} />
            {preview.duplicateCount > 0 ? <Row label="Duplicates removed" value={String(preview.duplicateCount)} colors={colors} /> : null}
            {preview.invalidCount > 0 ? <Row label="Invalid numbers" value={String(preview.invalidCount)} colors={colors} danger /> : null}
          </Card>

          <Card style={{ gap: spacing.xs, marginTop: spacing.md }}>
            <Row label={`${formatKobo(unitKobo)} × ${preview.validCount}`} value={formatKobo(preview.totalAmountKobo)} colors={colors} strong />
            <Row label="Wallet balance" value={formatKobo(preview.walletBalanceKobo)} colors={colors} />
          </Card>

          {!preview.sufficientFunds ? <Text style={[styles.error, { color: colors.danger, marginTop: spacing.md }]}>Insufficient wallet balance to cover this giveaway.</Text> : null}
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger, marginTop: spacing.md }]}>{error}</Text> : null}

          <View style={[styles.actions, { marginTop: spacing.md }]}>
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

/** Counts the numbers that look like valid Nigerian mobile numbers (same shape as the Buy data phone check). */
function countValidNumbers(input: string): number {
  return input
    .split(/[\s,]+/)
    .filter((n) => /^(\+?234|0)?\d{9,11}$/.test(n.replace(/\D/g, "")) && n.trim().length > 0).length;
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
  segment: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: spacing.sm, borderRadius: radius.sm },
  segmentText: { fontSize: fontSize.body, fontWeight: "700" },
  amountCard: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  amountPrefix: { fontSize: 28, fontWeight: "700" },
  recipientCard: { padding: 0, overflow: "hidden" },
  groupNote: { fontSize: fontSize.caption, fontWeight: "600", paddingHorizontal: spacing.md, paddingTop: spacing.md },
  recipientFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  hint: { fontSize: fontSize.caption, flexShrink: 1 },
  title: { fontSize: fontSize.subtitle, fontWeight: "800" },
  body: { fontSize: fontSize.body, lineHeight: 21 },
  plan: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, minHeight: 64 },
  planName: { fontSize: fontSize.body, fontWeight: "700" },
  planSub: { fontSize: fontSize.caption },
  price: { fontSize: fontSize.body, fontWeight: "800" },
  input: { minHeight: 120, fontSize: fontSize.body, lineHeight: 22, padding: spacing.md },
  amount: { flex: 1, fontSize: 28, fontWeight: "700", paddingVertical: spacing.xs },
  error: { fontSize: fontSize.body, lineHeight: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm },
});
