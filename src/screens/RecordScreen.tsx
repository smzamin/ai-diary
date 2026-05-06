import {useEffect, useState} from 'react'
import {View, Text, StyleSheet, Pressable, Alert} from 'react-native'
import {useNavigation} from '@react-navigation/native'
import {NativeStackNavigationProp} from '@react-navigation/native-stack'
import {useAuth} from '../contexts/AuthContext'
import WaveformPlaceholder from '../components/WaveformPlaceholder'
import {useTheme} from '../contexts/ThemeContext'
import {audioService, RecordingResult} from '../services/audioService'
import {routes} from '../constants/routes'
import {MicIcon, StopIcon} from '../components/Icons'
import {aiService} from '../services/aiService'

type RootStackParamList = {
  [routes.HOME]: undefined
  [routes.RECORD]: undefined
  [routes.ENTRY]: {entryId?: string; recordingUri?: string}
  [routes.TIMELINE]: undefined
  [routes.SETTINGS]: undefined
}

export default function RecordScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const {user} = useAuth()
  const {theme} = useTheme()
  const styles = createStyles(theme)
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [duration, setDuration] = useState(0)
  const [liveTranscript, setLiveTranscript] = useState('')
  const [level, setLevel] = useState(-160)
  const [streamController, setStreamController] = useState<{stop: () => Promise<void>} | null>(null)
  const [wsController, setWsController] = useState<any>(null)

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined
    if (recording) {
      interval = setInterval(() => setDuration((current: number) => current + 1), 1000)
    }
    return () => {
      if (interval) {
        clearInterval(interval)
      }
      // Clean up WS if still open
      if (wsController) {
        wsController.close()
      }
    }
  }, [recording])

  const handlePress = async () => {
    if (recording) {
      await stopRecording()
    } else {
      await startRecording()
    }
  }

  async function startRecording() {
    const granted = await audioService.requestPermissions()
    if (!granted) {
      Alert.alert('Permission required', 'Microphone access is required to record your diary.')
      return
    }

    setDuration(0)
    setLiveTranscript('')
    setRecording(true)

    try {
      // 1. Open WebSocket for real-time transcription
      const ws = await aiService.transcribeAudioWS((text) => {
        setLiveTranscript((prev) => prev + (prev ? ' ' : '') + text)
      })
      setWsController(ws)

      // 2. Start streaming recording (chunks)
      const controller = await audioService.startRecordingStream(
        async (uri) => {
          await aiService.sendFileChunk(ws.ws, uri)
        },
        (currentLevel) => {
          setLevel(currentLevel)
        }
      )
      setStreamController(controller)
    } catch (error) {
      setRecording(false)
      Alert.alert('Recording failed', 'Unable to start recording. Please try again.')
    }
  }

  async function stopRecording() {
    setRecording(false)
    setLevel(-160)

    if (!streamController) {
      return
    }

    if (!user?.id) {
      Alert.alert('Not signed in', 'Sign in first to save your diary entries.')
      return
    }

    setLoading(true)
    try {
      // Stop the stream (this sends the last chunk)
      await streamController.stop()

      // Close WS after a short delay to allow last chunk processing
      setTimeout(() => {
        if (wsController) wsController.close()
      }, 1000)

      setStreamController(null)
      setDuration(0)

      navigation.navigate(routes.ENTRY as any, {
        content: liveTranscript // Pass the live transcript we collected
      })
    } catch (error: any) {
      console.error('Recording stop error:', error)
      Alert.alert('Failed to stop recording', `Error: ${error.message || 'Unknown error occurred'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Capture your thoughts</Text>
      <Text style={styles.description}>
        Tap the button below to start sharing your day. Your voice will be transformed into a
        beautiful diary entry in real-time.
      </Text>

      <View style={styles.transcriptContainer}>
        <Text style={styles.transcriptLabel}>Live Transcript:</Text>
        <Text style={styles.transcriptText} numberOfLines={4}>
          {liveTranscript || (recording ? 'Listening...' : 'Transcript will appear here...')}
        </Text>
      </View>
      <View style={styles.mainContent}>
        <WaveformPlaceholder isRecording={recording} level={level} />
      </View>
      <Pressable
        style={[
          styles.recordButton,
          recording && styles.recordingButton,
          loading && styles.buttonDisabled
        ]}
        onPress={handlePress}
        disabled={loading}
      >
        <View style={styles.buttonContent}>
          {recording ? <StopIcon color="#FFF" size={24} /> : <MicIcon color="#FFF" size={24} />}
          <Text style={styles.recordButtonText}>
            {recording ? `Recording ${duration}s` : loading ? 'Saving...' : 'Start Recording'}
          </Text>
        </View>
      </Pressable>
      <Text style={styles.hint}>
        {recording
          ? 'Tap the button again to finish and save.'
          : 'Your audio is private and secure.'}
      </Text>
    </View>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      padding: 24,
      backgroundColor: theme.colors.background
    },
    mainContent: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center'
    },
    header: {
      fontSize: 24,
      fontWeight: '700',
      color: theme.colors.text,
      marginBottom: 12
    },
    description: {
      fontSize: 16,
      color: theme.colors.muted,
      lineHeight: 22,
      marginBottom: 24
    },
    transcriptContainer: {
      backgroundColor: theme.colors.surface || '#F8F9FA',
      padding: 16,
      borderRadius: 16,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border || '#EEE',
      minHeight: 100
    },
    transcriptLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.primary,
      textTransform: 'uppercase',
      marginBottom: 8,
      letterSpacing: 1
    },
    transcriptText: {
      fontSize: 15,
      color: theme.colors.text,
      lineHeight: 20,
      fontStyle: 'italic'
    },
    recordButton: {
      marginTop: 28,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
      height: 62,
      borderRadius: 32,
      shadowColor: theme.colors.primary,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 4
    },
    recordingButton: {
      backgroundColor: theme.colors.moodLow,
      shadowColor: theme.colors.moodLow
    },
    buttonDisabled: {
      opacity: 0.7
    },
    buttonContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center'
    },
    recordButtonText: {
      color: '#FFF',
      fontSize: 18,
      fontWeight: '700',
      marginLeft: 12
    },
    hint: {
      marginTop: 20,
      color: theme.colors.muted,
      fontSize: 14,
      textAlign: 'center',
      fontWeight: '500'
    }
  })
