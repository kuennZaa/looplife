import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import * as Clipboard from "expo-clipboard";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Button } from "../components/Button";

export function RecoveryKeyScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { pendingRegistration, completeRegistration } = useAuth();
  const recoveryKey = route?.params?.recoveryKey || pendingRegistration?.recoveryKey || "";
  const fromRegistration = !!route?.params?.fromRegistration;
  const resetDone = !!route?.params?.resetDone;
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      if (Platform.OS === "web") {
        const nav: any = (globalThis as any).navigator;
        if (nav?.clipboard?.writeText) await nav.clipboard.writeText(recoveryKey);
      } else {
        await Clipboard.setStringAsync(recoveryKey);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const onDone = async () => {
    if (fromRegistration && pendingRegistration) {
      await completeRegistration(pendingRegistration.tokens, pendingRegistration.user);
      return;
    }
    if (resetDone) {
      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
      return;
    }
    navigation.goBack();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>{t("auth.recoveryKeyTitle")}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 15, lineHeight: 22, marginBottom: 20 }}>
        {resetDone ? t("auth.recoverySuccess") : t("auth.recoveryKeyBody")}
      </Text>
      <View style={[styles.keyBox, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        <Text selectable style={[styles.keyText, { color: colors.text }]}>{recoveryKey}</Text>
      </View>
      <Button label={copied ? t("auth.copied") : t("auth.copy")} onPress={copy} variant="secondary" />
      <View style={{ height: 8 }} />
      <Button label={t("auth.recoveryKeySaved")} onPress={onDone} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 12 },
  keyBox: { borderWidth: 1, borderRadius: 12, padding: 20, marginBottom: 16, alignItems: "center" },
  keyText: { fontSize: 22, fontWeight: "700", letterSpacing: 2, textAlign: "center" },
});
