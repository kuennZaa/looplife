import React from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Field } from "../components/Field";
import { Button } from "../components/Button";

export function RegisterScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { register } = useAuth();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onSubmit = async () => {
    setError("");
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username.trim())) { setError(t("auth.usernameHint")); return; }
    if (password.length < 8) { setError(t("auth.passwordHint")); return; }
    if (password !== confirm) { setError(t("auth.passwordMismatch")); return; }
    setLoading(true);
    try {
      const { recoveryKey } = await register(username.trim(), password);
      navigation.replace("RecoveryKey", { recoveryKey, fromRegistration: true });
    } catch (e: any) {
      if (e?.data?.error === "username_unavailable") setError(t("auth.usernameUnavailable"));
      else setError(t("common.error"));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>{t("auth.register")}</Text>
        <Field label={t("auth.username")} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <Text style={{ color: colors.textMuted, marginTop: -6, marginBottom: 12, fontSize: 13 }}>{t("auth.usernameHint")}</Text>
        <Field label={t("auth.password")} value={password} onChangeText={setPassword} secureTextEntry />
        <Text style={{ color: colors.textMuted, marginTop: -6, marginBottom: 12, fontSize: 13 }}>{t("auth.passwordHint")}</Text>
        <Field label={t("auth.confirmPassword")} value={confirm} onChangeText={setConfirm} secureTextEntry />
        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={loading ? t("auth.registering") : t("auth.register")} onPress={onSubmit} loading={loading} />
        <View style={styles.row}>
          <Text style={{ color: colors.textMuted }}>{t("auth.hasAccount")} </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")}>
            <Text style={{ color: colors.accent, fontWeight: "600" }}>{t("auth.signIn")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 24 },
  row: { flexDirection: "row", justifyContent: "center", marginTop: 16 },
});
