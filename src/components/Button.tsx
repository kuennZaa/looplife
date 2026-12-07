import React from "react";
import { TouchableOpacity, Text, StyleSheet, ViewStyle, ActivityIndicator } from "react-native";
import { useTheme } from "../theme/ThemeContext";

type Props = { label: string; onPress: () => void; variant?: "primary" | "secondary" | "danger"; disabled?: boolean; loading?: boolean; style?: ViewStyle };
export function Button({ label, onPress, variant = "primary", disabled, loading, style }: Props) {
  const { colors } = useTheme();
  const bg = variant === "primary" ? colors.accent : variant === "danger" ? colors.danger : "transparent";
  const fg = variant === "primary" || variant === "danger" ? "#FFFFFF" : colors.text;
  const border = variant === "secondary" ? colors.border : "transparent";
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled || loading} style={[styles.btn, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.label, { color: fg }]}>{label}</Text>}
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: 12, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, marginVertical: 6 },
  label: { fontSize: 16, fontWeight: "600" },
});
