import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Audio } from 'expo-av';
import { useAuth } from '../contexts/AuthContext';
import WaveformPlaceholder from '../components/WaveformPlaceholder';
import { theme } from '../styles/theme';
import { diaryService, audioService as pocketbaseAudioService } from '../services/pocketbase';
import { aiService } from '../services/aiService';
import { audioService, RecordingResult } from '../services/audioService';
import { routes } from '../constants/routes';

export default function RecordScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [recordingInstance, setRecordingInstance] = useState<Audio.Recording | null>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (recording) {
      interval = setInterval(() => setDuration((current: number) => current + 1), 1000);
    }
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [recording]);

  async function startRecording() {
    const granted = await audioService.requestPermissions();
    if (!granted) {
      Alert.alert('Permission required', 'Microphone access is required to record your diary.');
      return;
    }

    setDuration(0);
    setRecording(true);

    try {
      const recordingObject = await audioService.startRecording();
      setRecordingInstance(recordingObject);
    } catch (error) {
      setRecording(false);
      Alert.alert('Recording failed', 'Unable to start recording. Please try again.');
    }
  }

  async function stopRecording() {
    setRecording(false);

    if (!recordingInstance) {
      return;
    }

    if (!user?.id) {
      Alert.alert('Not signed in', 'Sign in first to save your diary entries.');
      return;
    }

    setLoading(true);
    try {
      const recordingResult: RecordingResult = await audioService.stopRecording(recordingInstance);
      setRecordingInstance(null);

      const transcript = await aiService.transcribeAudio(recordingResult.uri);
      const formatted = await aiService.formatDiaryEntry(transcript);

      const entry = await diaryService.createEntry({
        user: [user.id],
        title: formatted.title,
        content: formatted.content,
        summary: formatted.summary,
        mood: formatted.mood,
        mood_score: formatted.mood_score,
        sentiment: formatted.sentiment,
      });

      await pocketbaseAudioService.uploadAudio(entry.id, recordingResult.uri);

      navigation.navigate(routes.ENTRY, { entryId: entry.id });
    } catch (error) {
      Alert.alert('Save failed', 'Unable to save your entry. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Hold to record your day</Text>
      <Text style={styles.description}>Tap and hold the button below while you speak. The app will transcribe your audio and create an AI diary entry.</Text>
      <WaveformPlaceholder />
      <Pressable
        style={[styles.recordButton, (loading || recording) && styles.buttonDisabled]}
        onPressIn={startRecording}
        onPressOut={stopRecording}
        disabled={loading}
      >
        <Text style={styles.recordButtonText}>
          {recording ? `Recording ${duration}s` : loading ? 'Saving...' : 'Hold to record'}
        </Text>
      </Pressable>
      <Text style={styles.hint}>Release when you are finished, then AI will summarize your entry.</Text>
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
    fontSize: 24,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: theme.colors.muted,
    lineHeight: 22,
    marginBottom: 24,
  },
  recordButton: {
    marginTop: 28,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: 62,
    borderRadius: 32,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  recordButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    marginTop: 16,
    color: theme.colors.muted,
    fontSize: 14,
    textAlign: 'center',
  },
});
