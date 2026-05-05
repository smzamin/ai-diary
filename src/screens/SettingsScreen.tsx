import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  Share,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { authService, diaryService } from "../services/pocketbase";
import { useState } from "react";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useTheme } from "../contexts/ThemeContext";
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from "react";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { theme, isDarkMode, toggleTheme } = useTheme();
  const styles = createStyles(theme);
  const [exporting, setExporting] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const email =
    typeof user?.email === "string" ? user.email : "No email available";

  useEffect(() => {
    const loadReminderState = async () => {
      try {
        const value = await AsyncStorage.getItem('@reminders_enabled')
        if (value !== null) {
          setRemindersEnabled(value === 'true')
        } else {
          setRemindersEnabled(false)
        }
      } catch (e) {
        console.error('Failed to load reminder state', e)
      }
    }
    loadReminderState()
  }, [])

  const toggleReminders = async () => {
    const newValue = !remindersEnabled
    try {
      if (newValue) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== 'granted') {
          Alert.alert('Permission required', 'Please enable notifications in your settings to receive daily reminders.');
          return;
        }
        
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "Time to reflect ✍️",
            body: "How was your day? Take a minute to record a voice entry in your diary.",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: 20,
            minute: 0,
          },
        });
      } else {
        await Notifications.cancelAllScheduledNotificationsAsync();
      }
      
      setRemindersEnabled(newValue)
      await AsyncStorage.setItem('@reminders_enabled', String(newValue))
    } catch (e) {
      console.error('Failed to toggle reminders', e)
      Alert.alert('Error', 'Could not update reminder settings.')
    }
  }

  const handleExportData = async () => {
    if (!user?.id) return;
    setExporting(true);
    try {
      const entries = await diaryService.listEntries(user?.id as string);
      if (entries.length === 0) {
        Alert.alert("No Entries", "You don't have any entries to export yet.");
        return;
      }

      let exportText = `AI Voice Diary Export - ${new Date().toLocaleDateString()}\n\n`;
      entries.forEach((entry: any, index: number) => {
        exportText += `--- Entry ${index + 1} ---\n`;
        exportText += `Date: ${new Date(entry.created).toLocaleString()}\n`;
        exportText += `Title: ${entry.title || "Untitled"}\n`;
        exportText += `Mood: ${entry.mood || "Not set"}\n\n`;
        exportText += `Summary:\n${entry.summary || "No summary"}\n`;
        exportText += `Transcript:\n${entry.transcript || "No transcript"}\n\n`;
      });

      await Share.share({
        title: "My AI Diary Export",
        message: exportText,
      });
    } catch (error) {
      console.error("Export error:", error);
      Alert.alert(
        "Export Failed",
        "There was an error exporting your diary entries.",
      );
    } finally {
      setExporting(false);
    }
  };

  const handleExportPDF = async () => {
    if (!user?.id) return;
    setExportingPDF(true);
    try {
      const entries = await diaryService.listEntries(user?.id as string);
      if (entries.length === 0) {
        Alert.alert("No Entries", "You don't have any entries to export yet.");
        return;
      }

      const htmlContent = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
              body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
              .header { border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
              h1 { color: #3b82f6; margin: 0; font-size: 28px; }
              .date-info { color: #64748b; font-size: 14px; margin-top: 5px; }
              .entry { margin-bottom: 40px; page-break-inside: avoid; }
              .entry-header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #e2e8f0; margin-bottom: 15px; padding-bottom: 5px; }
              .entry-title { font-size: 18px; font-weight: bold; color: #0f172a; }
              .entry-date { color: #64748b; font-size: 12px; }
              .mood-badge { background: #eff6ff; color: #3b82f6; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
              .summary-box { background: #f8fafc; border-left: 4px solid #3b82f6; padding: 15px; margin: 15px 0; font-style: italic; }
              .transcript { font-size: 14px; color: #334155; white-space: pre-wrap; }
              .footer { text-align: center; color: #94a3b8; font-size: 10px; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>AI Voice Diary</h1>
              <div class="date-info">Data Exported on ${new Date().toLocaleDateString()}</div>
            </div>
            ${entries
              .map(
                (entry: any) => `
              <div class="entry">
                <div class="entry-header">
                  <span class="entry-title">${entry.title || "Untitled moment"}</span>
                  <span class="entry-date">${new Date(entry.created).toLocaleString()}</span>
                </div>
                ${entry.mood ? `<div style="margin-bottom: 10px;"><span class="mood-badge">${entry.mood}</span></div>` : ""}
                <div class="summary-box">
                  <strong>Summary:</strong><br/>
                  ${entry.summary || "No summary available."}
                </div>
                <div class="transcript">
                  <strong>Full Transcript:</strong><br/>
                  ${entry.transcript || "No transcript available."}
                </div>
              </div>
            `,
              )
              .join("")}
            <div class="footer">
              Generated by AI Voice Diary
            </div>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      await Sharing.shareAsync(uri, {
        UTI: ".pdf",
        mimeType: "application/pdf",
      });
    } catch (error) {
      console.error("PDF Export error:", error);
      Alert.alert("Export Failed", "There was an error generating your PDF.");
    } finally {
      setExportingPDF(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and all your diary entries. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Everything",
          style: "destructive",
          onPress: async () => {
            try {
              if (user?.id) {
                await authService.deleteAccount(user.id as string);
                signOut();
              }
            } catch (error) {
              Alert.alert(
                "Error",
                "Could not delete account. Please try again later.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerSection}>
        <Text style={styles.header}>Settings</Text>
        <Text style={styles.description}>
          Manage your account, data, and privacy settings.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <View style={styles.profileInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{email[0].toUpperCase()}</Text>
            </View>
            <View>
              <Text style={styles.profileLabel}>Signed in as</Text>
              <Text style={styles.profileEmail}>{email}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.settingItem}
            onPress={toggleReminders}
          >
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Daily Reminders</Text>
              <Text style={styles.settingSubLabel}>
                Get notified to capture your day
              </Text>
            </View>
            <View
              style={[styles.toggle, remindersEnabled && styles.toggleActive]}
            >
              <View
                style={[
                  styles.toggleCircle,
                  remindersEnabled && styles.toggleCircleActive,
                ]}
              />
            </View>
          </Pressable>
          <View style={styles.separator} />
          <Pressable
            style={styles.settingItem}
            onPress={toggleTheme}
          >
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>App Theme</Text>
              <Text style={styles.settingSubLabel}>
                {isDarkMode ? "Dark Mode" : "Light Mode"}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data & Privacy</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.settingItem}
            onPress={handleExportPDF}
            disabled={exportingPDF}
          >
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Export to PDF</Text>
              <Text style={styles.settingSubLabel}>
                Generate a beautiful PDF of your diary
              </Text>
            </View>
            {exportingPDF ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <Text style={styles.chevron}>›</Text>
            )}
          </Pressable>
          <View style={styles.separator} />
          <Pressable
            style={styles.settingItem}
            onPress={handleExportData}
            disabled={exporting}
          >
            <View style={styles.settingTextContainer}>
              <Text style={styles.settingLabel}>Export to Text</Text>
              <Text style={styles.settingSubLabel}>
                Share all your entries as raw text
              </Text>
            </View>
            {exporting ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <Text style={styles.chevron}>›</Text>
            )}
          </Pressable>
          <View style={styles.separator} />
          <Pressable style={styles.settingItem} onPress={handleDeleteAccount}>
            <View style={styles.settingTextContainer}>
              <Text style={[styles.settingLabel, { color: "#B91C1C" }]}>
                Delete Account
              </Text>
              <Text style={styles.settingSubLabel}>
                Permanently remove all data
              </Text>
            </View>
            <Text style={[styles.chevron, { color: "#B91C1C" }]}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.footer}>
        <Pressable style={styles.signOutButton} onPress={signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
        <Text style={styles.version}>Version 1.0.0 (Production)</Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  headerSection: {
    marginBottom: 32,
  },
  header: {
    color: theme.colors.text,
    fontSize: 34,
    fontWeight: "800",
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  description: {
    color: theme.colors.muted,
    fontSize: 16,
    lineHeight: 22,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    color: theme.colors.muted,
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
    marginLeft: 4,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  profileInfo: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  avatarText: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "800",
  },
  profileLabel: {
    color: theme.colors.muted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 2,
  },
  profileEmail: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  settingTextContainer: {
    flex: 1,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  settingSubLabel: {
    color: theme.colors.muted,
    fontSize: 13,
  },
  chevron: {
    color: theme.colors.muted,
    fontSize: 24,
    fontWeight: "300",
    marginLeft: 8,
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginHorizontal: 16,
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#CBD5E1",
    padding: 2,
    justifyContent: "center",
  },
  toggleActive: {
    backgroundColor: theme.colors.primary,
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFF",
    transform: [{ translateX: 0 }],
  },
  toggleCircleActive: {
    transform: [{ translateX: 20 }],
  },
  footer: {
    marginTop: "auto",
    marginBottom: 40,
  },
  signOutButton: {
    backgroundColor: theme.colors.primaryLight,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    marginBottom: 16,
  },
  signOutText: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  version: {
    textAlign: "center",
    color: theme.colors.muted,
    fontSize: 12,
    fontWeight: "500",
  },
});
