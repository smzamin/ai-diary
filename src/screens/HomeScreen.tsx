import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { routes } from '../constants/routes';
import { theme } from '../styles/theme';
import { useAuth } from '../contexts/AuthContext';
import { diaryService } from '../services/pocketbase';

type Props = NativeStackScreenProps<Record<string, object | undefined>, typeof routes.HOME>;

type DiaryEntry = {
  id: string;
  title?: string;
  summary?: string;
  created?: string;
};

export default function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const displayName = typeof user?.name === 'string' ? user.name : 'friend';

  useEffect(() => {
    async function loadEntries() {
      if (!user?.id) {
        setEntries([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const data = await diaryService.listEntries(user.id as string);
        setEntries(data as DiaryEntry[]);
      } catch (error) {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    }

    loadEntries();
  }, [user]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome back, {displayName}.</Text>
      <Text style={styles.subtitle}>Record your day with a single tap and let AI write your diary.</Text>
      <Pressable style={styles.card} onPress={() => navigation.navigate(routes.RECORD)}>
        <Text style={styles.cardTitle}>Start a new voice entry</Text>
        <Text style={styles.cardDescription}>Hold the record button, speak for 30 seconds or more, and watch the AI transform your day.</Text>
      </Pressable>
      <Text style={styles.sectionHeading}>Recent entries</Text>
      {loading ? (
        <Text style={styles.loadingText}>Loading your entries…</Text>
      ) : entries.length === 0 ? (
        <Text style={styles.loadingText}>No entries yet. Record your first day now.</Text>
      ) : (
        <FlatList
          data={entries.slice(0, 3)}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.entryCard} onPress={() => navigation.navigate(routes.ENTRY, { entryId: item.id })}>
              <Text style={styles.entryTitle}>{item.title || 'Untitled diary entry'}</Text>
              <Text style={styles.entryText}>{item.summary || 'Tap to read the AI summary.'}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: theme.colors.background,
  },
  title: {
    color: theme.colors.text,
    fontSize: 30,
    fontWeight: '700',
    marginBottom: 12,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: 16,
    marginBottom: 24,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardTitle: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  cardDescription: {
    color: theme.colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  sectionHeading: {
    marginTop: 24,
    marginBottom: 12,
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  loadingText: {
    color: theme.colors.muted,
    fontSize: 15,
    marginTop: 8,
  },
  entryCard: {
    marginBottom: 14,
    padding: 18,
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  entryTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  entryText: {
    color: theme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
});
