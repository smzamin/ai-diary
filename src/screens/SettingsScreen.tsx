import { View, Text, StyleSheet, Pressable } from 'react-native';
import { theme } from '../styles/theme';
import { useAuth } from '../contexts/AuthContext';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const email = typeof user?.email === 'string' ? user.email : 'No email available';

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Settings</Text>
      <Text style={styles.description}>Configure account, notifications, and privacy options for your AI Voice Diary.</Text>
      <View style={styles.profileCard}>
        <Text style={styles.profileTitle}>Signed in as</Text>
        <Text style={styles.profileText}>{email}</Text>
      </View>
      <Pressable style={styles.signOutButton} onPress={signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: theme.colors.background,
  },
  header: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 12,
  },
  description: {
    color: theme.colors.muted,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 20,
  },
  profileCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  profileTitle: {
    color: theme.colors.muted,
    fontSize: 14,
    marginBottom: 8,
  },
  profileText: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  signOutButton: {
    backgroundColor: '#FEE2E2',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  signOutText: {
    color: '#B91C1C',
    fontSize: 16,
    fontWeight: '700',
  },
});
