import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { apiFetch } from "../lib/api";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import { Chip } from "../components/UI";
import type { Program } from "../types";

const PRESETS = ["Push","Pull","Legs","Upper","Lower","Front","Back","Chest","Shoulders","Arms","Core","Full Body","Cardio","Rest"];

const DEFAULT_DAYS = [
  { weekday: 0, label: "Push", isRest: false },
  { weekday: 1, label: "Pull", isRest: false },
  { weekday: 2, label: "Legs", isRest: false },
  { weekday: 3, label: "Upper", isRest: false },
  { weekday: 4, label: "Lower", isRest: false },
  { weekday: 5, label: "Full Body", isRest: false },
  { weekday: 6, label: "Rest", isRest: true },
];

export function ProgramEditorScreen({ navigation, route }: any) {
  const editing: Program | undefined = route?.params?.program;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [name, setName] = React.useState(editing?.name || "");
  const [days, setDays] = React.useState(() => {
    if (editing?.days?.length === 7) return [...editing.days].sort((a,b)=>a.weekday-b.weekday);
    return DEFAULT_DAYS;
  });
  const [selectedDay, setSelectedDay] = React.useState(0);
  const [custom, setCustom] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const dayNames = t("workout.dayLabels", { returnObjects: true }) as string[];
  const current = days.find(d => d.weekday === selectedDay)!;

  const setDay = (weekday: number, patch: Partial<{label:string;isRest:boolean}>) => {
    setDays(prev => prev.map(d => d.weekday === weekday ? { ...d, ...patch } : d));
  };

  const pickPreset = (p: string) => {
    if (p === "Rest") setDay(selectedDay, { label: "Rest", isRest: true });
    else setDay(selectedDay, { label: p, isRest: false });
  };

  const toggleCombine = (p: string) => {
    if (p === "Rest") { pickPreset("Rest"); return; }
    const cur = current.label;
    if (current.isRest || !cur || cur === "Rest") { setDay(selectedDay, { label: p, isRest: false }); return; }
    const parts = cur.split("+").map(s=>s.trim()).filter(Boolean);
    if (parts.includes(p)) {
      const next = parts.filter(x=>x!==p);
      setDay(selectedDay, { label: next.join(" + ") || "Rest", isRest: next.length === 0 });
    } else {
      setDay(selectedDay, { label: [...parts, p].join(" + "), isRest: false });
    }
  };

  const applyCustom = () => {
    const v = custom.trim();
    if (!v) return;
    setDay(selectedDay, { label: v, isRest: v.toLowerCase() === "rest" });
    setCustom("");
  };

  const save = async () => {
    const n = name.trim();
    if (!n) { Alert.alert(t("common.error"), t("workout.programName")); return; }
    setSaving(true);
    try {
      const payload = { name: n, days: days.map(d => ({ weekday: d.weekday, label: d.label || "Rest", isRest: !!d.isRest || d.label.toLowerCase() === "rest" })) };
      if (editing) {
        await apiFetch(`/api/workout/programs/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/api/workout/programs", { method: "POST", body: JSON.stringify(payload) });
      }
      navigation.goBack();
    } catch (e: any) {
      Alert.alert(t("common.error"), e?.data?.error || "");
    } finally { setSaving(false); }
  };

  const setActive = async () => {
    if (!editing) return;
    try { await apiFetch(`/api/workout/programs/${editing.id}/activate`, { method: "POST" }); navigation.goBack(); } catch {}
  };

  const del = () => {
    if (!editing) return;
    Alert.alert(t("common.delete"), t("workout.deleteProgramConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: async () => { try { await apiFetch(`/api/workout/programs/${editing.id}`, { method: "DELETE" }); navigation.goBack(); } catch {} } },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Field label={t("workout.programName")} value={name} onChangeText={setName} placeholder="PPL" />

        <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600", marginBottom: 8 }}>{t("workout.schedule")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
          {dayNames.map((dn, i) => (
            <TouchableOpacity key={i} onPress={() => setSelectedDay(i)} style={[styles.dayTab, { backgroundColor: selectedDay === i ? colors.accent : colors.surfaceAlt, borderColor: colors.border }]}>
              <Text style={{ color: selectedDay === i ? "#fff" : colors.text, fontWeight: "600", fontSize: 13 }}>{dn}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 4 }}>{dayNames[selectedDay]}</Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", marginBottom: 12 }}>{current?.label || "Rest"}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {PRESETS.map((p) => {
              const selected = p === "Rest" ? current.isRest : current.label.split("+").map(s=>s.trim()).includes(p);
              return <Chip key={p} label={t(`workout.presets.${p}`, { defaultValue: p })} selected={selected} onPress={() => toggleCombine(p)} />;
            })}
          </View>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600", marginTop: 8, marginBottom: 6 }}>{t("workout.customLabel")}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Field value={custom} onChangeText={setCustom} placeholder={t("workout.customLabel")} /></View>
            <TouchableOpacity onPress={applyCustom} style={[styles.applyBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}><Text style={{ color: colors.text, fontWeight: "600" }}>{t("common.add")}</Text></TouchableOpacity>
          </View>
        </View>

        <Button label={t("common.save")} onPress={save} loading={saving} />
        {editing && !editing.isActive ? <Button label={t("workout.setActive")} onPress={setActive} variant="secondary" /> : null}
        {editing ? <Button label={t("common.delete")} onPress={del} variant="danger" /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  dayTab: { paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginRight: 6, marginBottom: 6, minWidth: 42, alignItems: "center" },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 16 },
  applyBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 12 },
});
