import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { apiFetch } from "../lib/api";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import { Chip } from "../components/UI";
import { parseAmountToMinor, todayStr } from "../utils/format";
import type { Category, Transaction } from "../types";

export function AddTransactionScreen({ navigation, route }: any) {
  const editing: Transaction | undefined = route?.params?.tx;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [type, setType] = React.useState<"in" | "out">(editing?.type || "out");
  const [amount, setAmount] = React.useState(editing ? (editing.amount_minor / 100).toFixed(2) : "");
  const [categoryId, setCategoryId] = React.useState(editing?.category_id || "");
  const [date, setDate] = React.useState(editing?.date || todayStr());
  const [note, setNote] = React.useState(editing?.note || "");
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => { (async () => {
    try { const d = await apiFetch<any>("/api/categories"); setCategories(d.categories || []); } catch {}
  })(); }, []);

  React.useEffect(() => {
    if (!editing && !categoryId && categories.length > 0) {
      const other = categories.find((c) => c.name === "Other") || categories[0];
      setCategoryId(other.id);
    }
  }, [categories]);

  const onSave = async () => {
    setError("");
    const minor = parseAmountToMinor(amount);
    if (minor === null || minor <= 0) { setError(t("money.invalidAmount")); return; }
    if (!categoryId) { setError(t("money.selectCategory")); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setError(t("common.error")); return; }
    setLoading(true);
    try {
      const body = { type, amountMinor: minor, categoryId, date, note };
      if (editing) await apiFetch(`/api/transactions/${editing.id}`, { method: "PUT", body: JSON.stringify(body) });
      else await apiFetch("/api/transactions", { method: "POST", body: JSON.stringify(body) });
      navigation.goBack();
    } catch (e: any) {
      setError(e?.data?.error || t("common.error"));
    } finally { setLoading(false); }
  };

  const onDelete = () => {
    if (!editing) return;
    Alert.alert(t("common.delete"), t("money.deleteConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: async () => { try { await apiFetch(`/api/transactions/${editing.id}`, { method: "DELETE" }); navigation.goBack(); } catch {} } },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
          {(["in", "out"] as const).map((v) => (
            <TouchableOpacity key={v} onPress={() => setType(v)} style={[styles.typeBtn, { backgroundColor: type === v ? (v === "in" ? colors.success : colors.danger) : colors.surfaceAlt, borderColor: colors.border }]}>
              <Text style={{ color: type === v ? "#fff" : colors.text, fontWeight: "700" }}>{v === "in" ? t("money.in") : t("money.out")}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Field label={`${t("common.amount")} (THB)`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={t("money.amountPlaceholder")} />
        <Field label={t("common.date")} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
        <Field label={t("common.note")} value={note} onChangeText={setNote} placeholder={t("money.notePlaceholder")} />

        <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600", marginBottom: 8 }}>{t("money.category")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 8 }}>
          {categories.map((c) => (
            <Chip key={c.id} label={t(`categories.${c.name}`, { defaultValue: c.name })} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} color={c.color} />
          ))}
        </View>

        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={t("common.save")} onPress={onSave} loading={loading} />
        {editing ? <Button label={t("common.delete")} onPress={onDelete} variant="danger" /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  typeBtn: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
