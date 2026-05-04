import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { Audio } from 'expo-av';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { routes } from '../constants/routes';
import { theme } from '../styles/theme';
import { diaryService, getFileUrl } from '../services/pocketbase';

type Props = NativeStackScreenProps<Record<string, object | undefined>, typeof routes.ENTRY>;

type DiaryEntry = {
  title?: string;
  content?: string;
  summary?: string;
  mood?: string;
  sentiment?: string;
  audio_recording?: string;
};

export default function EntryScreen({ route }: Props) {
  const entryId = route.params?.entryId as string | undefined;
  const [entry, setEntry] = useState<DiaryEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    async function loadEntry() {
      if (!entryId) {
        setLoading(false);
        return;
      }

      try {
        const data = await diaryService.getEntry(entryId);
        setEntry(data as DiaryEntry);
      } catch (error) {
        setEntry(null);
      } finally {
        setLoading(false);
      }
    }

    loadEntry();
  }, [entryId]);

  useEffect(() => {
    return () => {
      sound?.unloadAsync();
    };
  }, [sound]);

  async function togglePlayback() {
    if (!entry?.audio_recording) {
      return;
    }

    const audioUri = getFileUrl(entry as Record<string, unknown>, 'audio_recording');
    if (!audioUri) {
      return;
    }

    if (!sound) {
      const { sound: newSound } = await Audio.Sound.createAsync({ uri: audioUri });
      setSound(newSound);
      await newSound.playAsync();
      setPlaying(true);
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setPlaying(false);
        }
      });
      return;
    }

    const status = await sound.getStatusAsync();
    if (status.isPlaying) {
      await sound.pauseAsync();
      setPlaying(false);
    } else {
      await sound.playAsync();
      setPlaying(true);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.sectionTitle}>{entry?.title || 'Diary entry'}</Text>
      <Text style={styles.entryText}>{entry?.content || 'No content available.'}</Text>
      <View style={styles.summarySection}>
        <Text style={styles.summaryLabel}>AI Summary</Text>
        <Text style={styles.summaryText}>{entry?.summary || 'No summary available.'}</Text>
      </View>
      <View style={styles.moodSection}>
        <Text style={styles.moodLabel}>Mood</Text>
        <Text style={styles.moodText}>{entry?.mood || 'Not set'}</Text>
      </View>
      <View style={styles.moodSection}>
        <Text style={styles.moodLabel}>Sentiment</Text>
        <Text style={styles.moodText}>{entry?.sentiment || 'Not set'}</Text>
      </View>
      {entry?.audio_recording ? (
        <Pressable style={styles.playButton} onPress={togglePlayback}>
          <Text style={styles.playText}>{playing ? 'Pause recording' : 'Play recording'}</Text>
        </Pressable>
      ) : null}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 16,
  },
  entryText: {
    color: theme.colors.text,
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 22,
  },
  summarySection: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
  },
  summaryLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    marginBottom: 8,
  },
  summaryText: {
    color: theme.colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  moodSection: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
  },
  moodLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    marginBottom: 8,
  },
  moodText: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  playButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  playText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
