import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { theme } from '../styles/theme';
import { useAuth } from '../contexts/AuthContext';
import { diaryService } from '../services/pocketbase';

type TimelineEntry = {
  id: string;
  mood?: string;
  mood_score?: number;
  created?: string;
  title?: string;
};

function formatDate(dateString?: string) {
  if (!dateString) return 'Unknown date';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

function moodColor(score?: number) {
  if (score === undefined) return theme.colors.muted;
  if (score >= 7) return theme.colors.moodGood;
  if (score >= 4) return theme.colors.moodNeutral;
  return theme.colors.moodLow;
}

export default function TimelineScreen() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTimeline() {
      if (!user?.id) {
        setEntries([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const data = await diaryService.listEntries(user.id as string);
        setEntries((data as TimelineEntry[]).slice(0, 8));
      } catch (error) {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    }

    loadTimeline();
  }, [user]);

  const monthlySummary = useMemo(() => {
    if (entries.length === 0) return 'Add your first voice entry to start tracking mood trends.';
    const average = entries.reduce((sum, entry) => sum + (entry.mood_score ?? 5), 0) / entries.length;
    const moodLabel = average >= 7 ? 'positive' : average >= 4 ? 'steady' : 'challenging';
    return `Your recent mood trend is ${moodLabel} with an average score of ${average.toFixed(1)}.`;
  }, [entries]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.header}>Monthly mood timeline</Text>
      <Text style={styles.subheader}>Track your recent emotional rhythm from AI diary entries.</Text>
      {loading ? (
        <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loading} />
      ) : entries.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No diary entries yet.</Text>
          <Text style={styles.emptyHint}>Record your first entry and the mood timeline will start here.</Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {entries.map((entry) => (
            <View key={entry.id} style={styles.timelineItem}>
              <View style={[styles.moodDot, { backgroundColor: moodColor(entry.mood_score) }]} />
              <View style={styles.entryMeta}>
                <Text style={styles.entryDate}>{formatDate(entry.created)}</Text>
                <Text style={styles.entryTitle}>{entry.title || entry.mood || 'Voice entry'}</Text>
              </View>
              <Text style={styles.entryScore}>{entry.mood_score ?? '-'}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={styles.insightCard}>
        <Text style={styles.insightTitle}>Insight</Text>
        <Text style={styles.insightText}>{monthlySummary}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.background,
  },
  contentContainer: {
    padding: 24,
  },
  header: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  subheader: {
    color: theme.colors.muted,
    fontSize: 16,
    marginBottom: 18,
  },
  timelineCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  moodLabel: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  moodDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
  },
  moodText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  insightCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 20,
  },
  insightTitle: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  insightText: {
    color: theme.colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
});
