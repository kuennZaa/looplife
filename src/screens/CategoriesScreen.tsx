import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../theme/ThemeContext";
import { apiFetch } from "../lib/api";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import type { Category } from "../types";

const COLORS = ["#7A8F7A","#6E7F8D","#8A8A7A","#8D7E8A","#7A848D","#8D8A7A","#808080","#A07A7A","#7A9AA0","#9A8A7A"];

export function CategoriesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [items, setItems] = React.useState<Category[]>([]);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(COLORS[0]);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try { const d = await apiFetch<any>("/api/categories"); setItems(d.categories || []); } catch {} finally { setLoading(false); }
  }, []);
  useFocusEffect(React.useCallback(() => { load(); }, [load]));

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    try {
      if (editing) {
        await apiFetch(`/api/categories/${editing.id}`, { method: "PUT", body: JSON.stringify({ name: n, color }) });
      } else {
        await apiFetch("/api/categories", { method: "POST", body: JSON.stringify({ name: n, color }) });
      }
      setName(""); setColor(COLORS[0]); setEditing(null); load();
    } catch (e: any) { Alert.alert(t("common.error"), e?.data?.error || ""); }
  };

  const del = (c: Category) => {
    Alert.alert(t("common.delete"), t("money.deleteCategoryConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: async () => { try { await apiFetch(`/api/categories/${c.id}`, { method: "DELETE" }); load(); } catch (e: any) { Alert.alert(t("common.error"), e?.data?.error || ""); } } },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{editing ? t("common.edit") : t("money.newCategory")}</Text>
        <Field label={t("money.categoryName")} value={name} onChangeText={setName} />
        <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600", marginBottom: 8 }}>{t("money.color")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 8 }}>
          {COLORS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setColor(c)} style={[styles.colorDot, { backgroundColor: c, borderColor: color === c ? colors.text : "transparent" }]} />
          ))}
        </View>
        <Button label={t("common.save")} onPress={save} />
        {editing ? <Button label={t("common.cancel")} onPress={() => { setEditing(null); setName(""); }} variant="secondary" /> : null}
      </View>

      {items.map((c) => (
        <View key={c.id} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.dot, { backgroundColor: c.color }]} />
          <Text style={{ color: colors.text, flex: 1, fontSize: 15 }}>{t(`categories.${c.name}`, { defaultValue: c.name })}</Text>
          <TouchableOpacity onPress={() => { setEditing(c); setName(c.name); setColor(c.color); }} style={styles.action}><Text style={{ color: colors.accent }}>{t("common.edit")}</Text></TouchableOpacity>
          {!c.is_system && <TouchableOpacity onPress={() => del(c)} style={styles.action}><Text style={{ color: colors.danger }}>{t("common.delete")}</Text></TouchableOpacity>}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", padding: 14, borderWidth: 1, borderRadius: 12, marginBottom: 8 },
  dot: { width: 14, height: 14, borderRadius: 7, marginRight: 10 },
  action: { paddingHorizontal: 8, paddingVertical: 6 },
  colorDot: { width: 32, height: 32, borderRadius: 16, marginRight: 10, marginBottom: 10, borderWidth: 2 },
});
