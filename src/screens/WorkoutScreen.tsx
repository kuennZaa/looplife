import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../theme/ThemeContext";
import { apiFetch } from "../lib/api";
import { todayStr } from "../utils/format";
import { Card } from "../components/Layout";
import { Button } from "../components/Button";
import type { Program, WorkoutDay } from "../types";

export function WorkoutScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [programs, setPrograms] = React.useState<Program[]>([]);
  const [today, setToday] = React.useState<WorkoutDay | null>(null);
  const [month, setMonth] = React.useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; });
  const [calendar, setCalendar] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(false);
  const todayDate = todayStr();

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [p, tday, cal] = await Promise.all([
        apiFetch<any>("/api/workout/programs"),
        apiFetch<any>(`/api/workout/today?date=${todayDate}`),
        apiFetch<any>(`/api/workout/calendar?month=${month}&today=${todayDate}`),
      ]);
      setPrograms(p.programs || []);
      setToday(tday);
      setCalendar(cal.days || []);
    } catch (e) {
      // ignore
    } finally { setLoading(false); }
  }, [month, todayDate]);

  useFocusEffect(React.useCallback(() => { load(); }, [load]));

  const toggleToday = async () => {
    if (!today) return;
    try {
      await apiFetch("/api/workout/check", { method: "POST", body: JSON.stringify({ date: todayDate, toggle: true }) });
      load();
    } catch {}
  };

  const toggleDay = async (day: any) => {
    if (day.isRest && !day.markedRest && day.scheduledRest) return;
    try {
      await apiFetch("/api/workout/check", { method: "POST", body: JSON.stringify({ date: day.date, toggle: true }) });
      load();
    } catch {}
  };

  const onDayPress = (day: any) => {
    const actions: any[] = [];
    if (!day.scheduledRest) {
      actions.push({ text: day.checked ? t("workout.uncheck") : t("workout.checkIn"), onPress: () => toggleDay(day) });
    }
    actions.push({
      text: day.markedRest ? t("workout.unmarkRest") : t("workout.markRest"),
      onPress: async () => {
        try { await apiFetch("/api/workout/check", { method: "POST", body: JSON.stringify({ date: day.date, markedRest: !day.markedRest, checked: false }) }); load(); } catch {}
      }
    });
    actions.push({ text: t("common.cancel"), style: "cancel" });
    Alert.alert(day.date, `${t("workout.todayWorkout")}: ${day.label}`, actions);
  };

  const active = programs.find((p) => p.isActive);
  const monthLabel = () => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleString(i18n.language, { month: "long", year: "numeric" });
  };
  const shiftMonth = (dir: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`);
  };

  const grid = React.useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const firstWeekday = (first.getDay() + 6) % 7; // Mon=0
    const cells: any[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (const day of calendar) cells.push(day);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [calendar, month]);

  const statusColor = (status: string) => {
    if (status === "checked") return { bg: colors.checkedSoft, border: colors.checked, text: colors.checked };
    if (status === "missed") return { bg: colors.missedSoft, border: colors.missed, text: colors.missed };
    if (status === "rest") return { bg: colors.surface, border: colors.border, text: colors.textMuted };
    return { bg: colors.surface, border: colors.border, text: colors.text };
  };

  const dayLabels = (t("workout.dayLabels", { returnObjects: true }) as unknown as string[]) || ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}>

      <Card>
        <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 6 }}>{t("workout.todayWorkout")}</Text>
        {active && today ? (
          <>
            <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700", marginBottom: 4 }}>
              {today.label}
            </Text>
            <Text style={{ color: colors.textMuted, marginBottom: 14 }}>{active.name} · {todayDate}</Text>
            {today.isRest ? (
              <View style={[styles.restPill, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <Text style={{ color: colors.textMuted, fontWeight: "600" }}>{t("workout.rest")}</Text>
              </View>
            ) : (
              <TouchableOpacity onPress={toggleToday} style={[styles.checkBtn, { backgroundColor: today.checked ? colors.checkedSoft : colors.surfaceAlt, borderColor: today.checked ? colors.checked : colors.border }]}>
                <Text style={{ color: today.checked ? colors.checked : colors.text, fontSize: 16, fontWeight: "700" }}>
                  {today.checked ? `✓ ${t("workout.checked")}` : t("workout.checkIn")}
                </Text>
              </TouchableOpacity>
            )}
            <Text style={{ color: colors.textMuted, marginTop: 10, fontSize: 13 }}>{t("workout.tapToToggle")}</Text>
          </>
        ) : (
          <>
            <Text style={{ color: colors.text, fontSize: 16, marginBottom: 12 }}>{t("workout.noProgramHint")}</Text>
            <Button label={t("workout.createProgram")} onPress={() => navigation.navigate("ProgramEditor")} />
          </>
        )}
      </Card>

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{t("workout.calendar")}</Text>
        <TouchableOpacity onPress={() => navigation.navigate("ProgramEditor", { program: active })}>
          <Text style={{ color: colors.accent, fontWeight: "600" }}>{active ? t("workout.editProgram") : t("workout.createProgram")}</Text>
        </TouchableOpacity>
      </View>

      <Card>
        <View style={styles.periodRow}>
          <TouchableOpacity onPress={() => shiftMonth(-1)} style={styles.arrow}><Text style={{ color: colors.text, fontSize: 20 }}>‹</Text></TouchableOpacity>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>{monthLabel()}</Text>
          <TouchableOpacity onPress={() => shiftMonth(1)} style={styles.arrow}><Text style={{ color: colors.text, fontSize: 20 }}>›</Text></TouchableOpacity>
        </View>
        <View style={styles.weekRow}>
          {dayLabels.map((d: string) => (
            <Text key={d} style={[styles.weekDay, { color: colors.textMuted }]}>{d}</Text>
          ))}
        </View>
        <View style={styles.grid}>
          {grid.map((day, idx) => {
            if (!day) return <View key={`e-${idx}`} style={styles.cell} />;
            const sc = statusColor(day.status);
            const isToday = day.date === todayDate;
            return (
              <TouchableOpacity key={day.date} style={styles.cell} onPress={() => onDayPress(day)}>
                <View style={[styles.dayBox, { backgroundColor: sc.bg, borderColor: isToday ? colors.accent : sc.border, borderWidth: isToday ? 2 : 1 }]}>
                  <Text style={{ color: sc.text, fontWeight: "700", fontSize: 13 }}>{Number(day.date.slice(8))}</Text>
                  <Text style={{ color: sc.text, fontSize: 8, marginTop: 2 }} numberOfLines={1}>
                    {day.status === "checked" ? "✓" : day.status === "missed" ? "–" : day.isRest ? "·" : ""}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.legend}>
          <LegendDot color={colors.checked} label={t("workout.checked")} />
          <LegendDot color={colors.missed} label={t("workout.missed")} />
          <LegendDot color={colors.border} label={t("workout.rest")} />
        </View>
      </Card>

      {programs.length > 0 && (
        <Card>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("workout.programs")}</Text>
          {programs.map((p) => (
            <TouchableOpacity key={p.id} onPress={() => navigation.navigate("ProgramEditor", { program: p })} style={[styles.programRow, { borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: "500" }}>{p.name}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 2 }}>{p.isActive ? t("workout.active") : ""}</Text>
              </View>
              {p.isActive ? <Text style={{ color: colors.accent, fontWeight: "700" }}>●</Text> : null}
            </TouchableOpacity>
          ))}
          <Button label={t("workout.createProgram")} onPress={() => navigation.navigate("ProgramEditor")} variant="secondary" />
        </Card>
      )}
    </ScrollView>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginRight: 14 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginRight: 6 }} />
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  restPill: { minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  checkBtn: { minHeight: 52, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  periodRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekDay: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.2857%", aspectRatio: 1, padding: 2 },
  dayBox: { flex: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  legend: { flexDirection: "row", marginTop: 12, flexWrap: "wrap" },
  programRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1 },
});
