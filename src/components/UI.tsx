import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { useTheme } from "../theme/ThemeContext";

type ChipProps = { label: string; selected?: boolean; onPress: () => void; color?: string };
export function Chip({ label, selected, onPress, color }: ChipProps) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, { borderColor: selected ? (color || colors.accent) : colors.border, backgroundColor: selected ? (color ? color + "22" : colors.accentSoft) : "transparent" }]}>
      <Text style={{ color: selected ? (color || colors.accent) : colors.textMuted, fontWeight: selected ? "700" : "500" }}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.seg, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}> 
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <TouchableOpacity key={o.value} onPress={() => onChange(o.value)} style={[styles.segItem, sel && { backgroundColor: colors.surface }]}> 
            <Text style={{ color: sel ? colors.text : colors.textMuted, fontWeight: sel ? "700" : "500", fontSize: 14 }}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Empty({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}><Text style={{ color: colors.textMuted, fontSize: 15, textAlign: "center" }}>{message}</Text></View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  seg: { flexDirection: "row", borderWidth: 1, borderRadius: 12, padding: 3, marginBottom: 12 },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: "center" },
  empty: { paddingVertical: 32, alignItems: "center" },
});
