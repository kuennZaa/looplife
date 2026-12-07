import React from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import { apiFetch } from "../lib/api";

export function ForgotPasswordScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [username, setUsername] = React.useState("");
  const [recoveryKey, setRecoveryKey] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onSubmit = async () => {
    setError("");
    if (newPassword.length < 8) { setError(t("auth.passwordHint")); return; }
    if (newPassword !== confirm) { setError(t("auth.passwordMismatch")); return; }
    setLoading(true);
    try {
      const data = await apiFetch<any>("/api/auth/recover/reset", {
        method: "POST", auth: false,
        body: JSON.stringify({ username: username.trim(), recoveryKey, newPassword }),
      });
      navigation.replace("RecoveryKey", { recoveryKey: data.recoveryKey, fromRegistration: false, resetDone: true });
    } catch (e: any) {
      setError(t("auth.recoveryFailed"));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>{t("auth.recoveryTitle")}</Text>
        <Text style={{ color: colors.textMuted, marginBottom: 16, lineHeight: 22 }}>{t("auth.recoveryIntro")}</Text>
        <View style={[styles.notice, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, lineHeight: 20 }}>{t("auth.recoveryContact")}</Text>
        </View>
        <Field label={t("auth.username")} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <Field label={t("auth.recoveryKey")} value={recoveryKey} onChangeText={setRecoveryKey} autoCapitalize="characters" autoCorrect={false} />
        <Field label={t("auth.newPassword")} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
        <Field label={t("auth.confirmPassword")} value={confirm} onChangeText={setConfirm} secureTextEntry />
        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={loading ? t("common.loading") : t("auth.resetPassword")} onPress={onSubmit} loading={loading} />
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ alignItems: "center", padding: 12 }}>
          <Text style={{ color: colors.accent }}>{t("common.back")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 8 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 20 },
});
