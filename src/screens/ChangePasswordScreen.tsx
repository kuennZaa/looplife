import React from "react";
import { Text, ScrollView, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import { apiFetch } from "../lib/api";

export function ChangePasswordScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { logout } = useAuth();
  const [currentPassword, setCurrent] = React.useState("");
  const [newPassword, setNew] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onSave = async () => {
    setError("");
    if (newPassword.length < 8) { setError(t("auth.passwordHint")); return; }
    if (newPassword !== confirm) { setError(t("auth.passwordMismatch")); return; }
    setLoading(true);
    try {
      await apiFetch("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      Alert.alert(t("settings.passwordChanged"));
      await logout();
    } catch (e: any) {
      setError(e?.data?.error === "invalid_current_password" ? t("auth.invalidCredentials") : t("common.error"));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Field label={t("auth.currentPassword")} value={currentPassword} onChangeText={setCurrent} secureTextEntry />
        <Field label={t("auth.newPassword")} value={newPassword} onChangeText={setNew} secureTextEntry />
        <Field label={t("auth.confirmPassword")} value={confirm} onChangeText={setConfirm} secureTextEntry />
        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={t("common.save")} onPress={onSave} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
