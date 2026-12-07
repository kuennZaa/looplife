import React from "react";
import { TextInput, View, Text, StyleSheet, TextInputProps } from "react-native";
import { useTheme } from "../theme/ThemeContext";

type Props = TextInputProps & { label?: string; error?: string };
export function Field({ label, error, style, ...props }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text, borderColor: error ? colors.danger : colors.border }, style]}
        {...props}
      />
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  error: { marginTop: 4, fontSize: 13 },
});
