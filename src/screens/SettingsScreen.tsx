import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { Card } from "../components/Layout";
import { Button } from "../components/Button";
import { setLanguage, Lang } from "../i18n";
import Constants from "expo-constants";

export function SettingsScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { colors, name, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const version = Constants.expoConfig?.version || "1.0.0";

  const changeLang = async (lang: Lang) => {
    await setLanguage(lang);
  };

  const onLogout = () => {
    Alert.alert(t("auth.logout"), "", [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("auth.logout"), style: "destructive", onPress: () => logout() },
    ]);
  };

  const LangBtn = ({ code, label }: { code: Lang; label: string }) => (
    <TouchableOpacity onPress={() => changeLang(code)} style={[styles.option, { borderColor: i18n.language === code ? colors.accent : colors.border, backgroundColor: i18n.language === code ? colors.accentSoft : "transparent" }]}>
      <Text style={{ color: i18n.language === code ? colors.accent : colors.text, fontWeight: i18n.language === code ? "700" : "500" }}>{label}</Text>
    </TouchableOpacity>
  );

  const ThemeBtn = ({ value, label }: { value: "light" | "dark"; label: string }) => (
    <TouchableOpacity onPress={() => setTheme(value)} style={[styles.option, { borderColor: name === value ? colors.accent : colors.border, backgroundColor: name === value ? colors.accentSoft : "transparent" }]}>
      <Text style={{ color: name === value ? colors.accent : colors.text, fontWeight: name === value ? "700" : "500" }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card>
        <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 4 }}>{t("settings.account")}</Text>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>{user?.username}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 8 }}>{t("settings.dataPrivate")}</Text>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("settings.language")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <LangBtn code="en" label="English" />
          <LangBtn code="th" label="ไทย" />
          <LangBtn code="de" label="Deutsch" />
        </View>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("settings.theme")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <ThemeBtn value="light" label={t("settings.light")} />
          <ThemeBtn value="dark" label={t("settings.dark")} />
        </View>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("settings.account")}</Text>
        <Button label={t("settings.changePassword")} onPress={() => navigation.navigate("ChangePassword")} variant="secondary" />
        <Button label={t("auth.logout")} onPress={onLogout} variant="secondary" />
        <Button label={t("settings.deleteAccount")} onPress={() => navigation.navigate("DeleteAccount")} variant="danger" />
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 10 }}>{t("settings.about")}</Text>
        <Text style={{ color: colors.textMuted, marginBottom: 6 }}>{t("settings.version")}: {version}</Text>
        <Text style={{ color: colors.textMuted, lineHeight: 20 }}>{t("settings.contactRecovery")}</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  option: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginRight: 8, marginBottom: 8, minWidth: 90, alignItems: "center" },
});
