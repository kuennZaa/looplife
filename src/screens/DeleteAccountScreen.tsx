import React from "react";
import { Text, ScrollView, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Field } from "../components/Field";
import { Button } from "../components/Button";
import { apiFetch } from "../lib/api";

export function DeleteAccountScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { logout } = useAuth();
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onDelete = async () => {
    setError("");
    if (!password) { setError(t("settings.deleteAccountConfirm")); return; }
    setLoading(true);
    try {
      await apiFetch("/api/auth/account", { method: "DELETE", body: JSON.stringify({ password }) });
      await logout();
    } catch (e: any) {
      setError(t("auth.invalidCredentials"));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.text, fontSize: 16, lineHeight: 24, marginBottom: 16 }}>{t("settings.deleteAccountBody")}</Text>
        <Field label={t("settings.deleteAccountConfirm")} value={password} onChangeText={setPassword} secureTextEntry />
        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={t("settings.deleteAccount")} onPress={onDelete} loading={loading} variant="danger" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
