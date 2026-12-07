import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../theme/ThemeContext";
import { apiFetch } from "../lib/api";
import { formatTHB, todayStr, monthStr } from "../utils/format";
import { Card } from "../components/Layout";
import { Button } from "../components/Button";
import { Segmented, Empty, Chip } from "../components/UI";
import type { Transaction } from "../types";

type Period = "day" | "month" | "year";

export function MoneyScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [period, setPeriod] = React.useState<Period>("month");
  const [cursor, setCursor] = React.useState(new Date());
  const [summary, setSummary] = React.useState<any>(null);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(false);

  const dateStr = React.useMemo(() => {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, [cursor]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      let sumUrl = "";
      let from = "", to = "";
      if (period === "day") { sumUrl = `/api/transactions/summary/day?date=${y}-${m}-${d}`; from = `${y}-${m}-${d}`; to = from; }
      if (period === "month") { sumUrl = `/api/transactions/summary/month?month=${y}-${m}`; from = `${y}-${m}-01`; const last = new Date(y, cursor.getMonth()+1,0).getDate(); to = `${y}-${m}-${String(last).padStart(2,"0")}`; }
      if (period === "year") { sumUrl = `/api/transactions/summary/year?year=${y}`; from = `${y}-01-01`; to = `${y}-12-31`; }
      const [s, tx] = await Promise.all([
        apiFetch<any>(sumUrl),
        apiFetch<any>(`/api/transactions?from=${from}&to=${to}`),
      ]);
      setSummary(s);
      setTransactions(tx.transactions || []);
    } catch (e) {
      // keep stale
    } finally { setLoading(false); }
  }, [cursor, period]);

  useFocusEffect(React.useCallback(() => { load(); }, [load]));

  const shift = (dir: number) => {
    const d = new Date(cursor);
    if (period === "day") d.setDate(d.getDate() + dir);
    if (period === "month") d.setMonth(d.getMonth() + dir);
    if (period === "year") d.setFullYear(d.getFullYear() + dir);
    setCursor(d);
  };

  const periodLabel = () => {
    const y = cursor.getFullYear();
    const m = cursor.toLocaleString(i18n.language, { month: "long" });
    if (period === "day") return `${cursor.getDate()} ${m} ${y}`;
    if (period === "month") return `${m} ${y}`;
    return String(y);
  };

  const onDelete = (id: string) => {
    Alert.alert(t("common.delete"), t("money.deleteConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: async () => { try { await apiFetch(`/api/transactions/${id}`, { method: "DELETE" }); load(); } catch {} } },
    ]);
  };

  const byCategory = (summary?.byCategory || []).filter((c: any) => c.type === "out");

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}>
      <Segmented
        options={[{ value: "day", label: t("money.day") }, { value: "month", label: t("money.month") }, { value: "year", label: t("money.year") }]}
        value={period} onChange={(v) => setPeriod(v as Period)} />
      <View style={styles.periodRow}>
        <TouchableOpacity onPress={() => shift(-1)} style={styles.arrow}><Text style={{ color: colors.text, fontSize: 20 }}>‹</Text></TouchableOpacity>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{periodLabel()}</Text>
        <TouchableOpacity onPress={() => shift(1)} style={styles.arrow}><Text style={{ color: colors.text, fontSize: 20 }}>›</Text></TouchableOpacity>
      </View>

      <Card>
        <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 8 }}>{t("money.summary")}</Text>
        <View style={styles.summaryRow}>
          <SummaryBox label={t("common.income")} value={formatTHB(summary?.incomeMinor || 0)} color={colors.success} />
          <SummaryBox label={t("common.expense")} value={formatTHB(summary?.expenseMinor || 0)} color={colors.danger} />
        </View>
        <View style={[styles.balanceRow, { borderTopColor: colors.border }]}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>{t("common.balance")}</Text>
          <Text style={{ color: (summary?.balanceMinor || 0) >= 0 ? colors.success : colors.danger, fontSize: 20, fontWeight: "700" }}>
            {formatTHB(summary?.balanceMinor || 0)}
          </Text>
        </View>
      </Card>

      {byCategory.length > 0 && (
        <Card>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("money.byCategory")}</Text>
          {byCategory.map((c: any) => {
            const max = Math.max(...byCategory.map((x: any) => Number(x.total_minor)), 1);
            const pct = (Number(c.total_minor) / max) * 100;
            return (
              <View key={c.category_id} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ color: colors.text, fontSize: 14 }}>{t(`categories.${c.category_name}`, { defaultValue: c.category_name })}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 14 }}>{formatTHB(Number(c.total_minor))}</Text>
                </View>
                <View style={{ height: 6, backgroundColor: colors.surfaceAlt, borderRadius: 3 }}>
                  <View style={{ height: 6, width: `${pct}%`, backgroundColor: c.category_color || colors.accent, borderRadius: 3 }} />
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8, marginTop: 4 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{t("money.recent")}</Text>
        <TouchableOpacity onPress={() => navigation.navigate("Categories")}><Text style={{ color: colors.accent, fontWeight: "600" }}>{t("money.categories")}</Text></TouchableOpacity>
      </View>

      {transactions.length === 0 ? <Empty message={t("money.noEntries")} /> : transactions.map((tx) => (
        <TouchableOpacity key={tx.id} onPress={() => navigation.navigate("AddTransaction", { tx })} onLongPress={() => onDelete(tx.id)}>
          <View style={[styles.txRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: "500" }}>{t(`categories.${tx.category_name}`, { defaultValue: tx.category_name })}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 2 }}>{tx.date}{tx.note ? ` · ${tx.note}` : ""}</Text>
            </View>
            <Text style={{ color: tx.type === "in" ? colors.success : colors.danger, fontSize: 16, fontWeight: "700" }}>
              {tx.type === "in" ? "+" : "-"}{formatTHB(Number(tx.amount_minor))}
            </Text>
          </View>
        </TouchableOpacity>
      ))}

      <View style={{ height: 12 }} />
      <Button label={t("money.addEntry")} onPress={() => navigation.navigate("AddTransaction")} />
    </ScrollView>
  );
}

function SummaryBox({ label, value, color }: { label: string; value: string; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color, fontSize: 20, fontWeight: "700", marginTop: 4 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  periodRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, paddingHorizontal: 4 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  summaryRow: { flexDirection: "row", gap: 16 },
  balanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, marginTop: 14, paddingTop: 14 },
  txRow: { flexDirection: "row", alignItems: "center", padding: 14, borderWidth: 1, borderRadius: 12, marginBottom: 8 },
});
