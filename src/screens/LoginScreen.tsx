import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Field } from "../components/Field";
import { Button } from "../components/Button";

export function LoginScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { login } = useAuth();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [stay, setStay] = React.useState(true);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const onSubmit = async () => {
    setError("");
    if (!username.trim() || !password) { setError(t("auth.invalidCredentials")); return; }
    setLoading(true);
    try {
      await login(username.trim(), password, stay);
    } catch (e: any) {
      setError(t("auth.invalidCredentials"));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.brand, { color: colors.text }]}>LoopLife</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>{t("auth.login")}</Text>
        <Field label={t("auth.username")} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <Field label={t("auth.password")} value={password} onChangeText={setPassword} secureTextEntry />
        <TouchableOpacity onPress={() => setStay(!stay)} style={styles.checkRow}>
          <View style={[styles.box, { borderColor: colors.border, backgroundColor: stay ? colors.accent : "transparent" }]}>
            {stay ? <Text style={{ color: "#fff", fontWeight: "700" }}>✓</Text> : null}
          </View>
          <Text style={{ color: colors.text, marginLeft: 10, fontSize: 15 }}>{t("auth.stayLoggedIn")}</Text>
        </TouchableOpacity>
        {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
        <Button label={loading ? t("auth.loggingIn") : t("auth.signIn")} onPress={onSubmit} loading={loading} />
        <TouchableOpacity onPress={() => navigation.navigate("ForgotPassword")} style={styles.linkBtn}>
          <Text style={{ color: colors.accent, fontSize: 15 }}>{t("auth.forgotPassword")}</Text>
        </TouchableOpacity>
        <View style={styles.row}>
          <Text style={{ color: colors.textMuted }}>{t("auth.noAccount")} </Text>
          <TouchableOpacity onPress={() => navigation.navigate("Register")}>
            <Text style={{ color: colors.accent, fontWeight: "600" }}>{t("auth.createOne")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center" },
  brand: { fontSize: 36, fontWeight: "700", marginBottom: 4 },
  sub: { fontSize: 16, marginBottom: 28 },
  checkRow: { flexDirection: "row", alignItems: "center", marginBottom: 16, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  linkBtn: { alignItems: "center", paddingVertical: 12 },
  row: { flexDirection: "row", justifyContent: "center", marginTop: 8 },
});
