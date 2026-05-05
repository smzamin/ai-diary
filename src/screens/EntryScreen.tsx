import {useEffect, useState, useMemo} from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  TextInput,
  Alert,
  Share
} from 'react-native'
import {useAudioPlayer, useAudioPlayerStatus} from 'expo-audio'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import {routes} from '../constants/routes'
import {useAuth} from '../contexts/AuthContext'
import {useTheme} from '../contexts/ThemeContext'
import {diaryService, getFileUrl, pocketbaseAudioService} from '../services/pocketbase'
import {aiService} from '../services/aiService'
import {TrashIcon, EditIcon, CheckIcon, ShareIcon} from '../components/Icons'
import {useDiaryEntry, useUpdateEntry, useDeleteEntry, useCreateEntry} from '../hooks/useDiary'
import {useQueryClient} from '@tanstack/react-query'
import {syncService} from '../services/syncService'

type RootStackParamList = {
  [routes.HOME]: undefined
  [routes.RECORD]: undefined
  [routes.ENTRY]: {entryId?: string; recordingUri?: string; content?: string}
  [routes.TIMELINE]: undefined
  [routes.SETTINGS]: undefined
}

type Props = NativeStackScreenProps<RootStackParamList, typeof routes.ENTRY>

export default function EntryScreen({route, navigation}: Props) {
  const entryIdFromParams = route.params?.entryId
  const recordingUri = route.params?.recordingUri
  const initialContent = route.params?.content
  const {user} = useAuth()
  const {theme} = useTheme()
  const styles = useMemo(() => createStyles(theme), [theme])

  const [localEntry, setLocalEntry] = useState<any>(null)
  const [isProcessing, setIsProcessing] = useState(!!recordingUri || !!initialContent)
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {data: remoteEntry, isLoading: isQueryLoading} = useDiaryEntry(entryIdFromParams)
  const updateEntryMutation = useUpdateEntry()
  const deleteEntryMutation = useDeleteEntry()
  const createEntryMutation = useCreateEntry()

  const queryClient = useQueryClient()
  const entry = recordingUri || initialContent ? localEntry : remoteEntry
  const loading = isQueryLoading

  // Edit states
  const [editedMood, setEditedMood] = useState('')
  const [editedSentiment, setEditedSentiment] = useState('')
  const [editedNotes, setEditedNotes] = useState('')

  useEffect(() => {
    if (remoteEntry) {
      setEditedMood(remoteEntry.mood || '')
      setEditedSentiment(remoteEntry.sentiment || '')
      setEditedNotes(remoteEntry.personal_notes || '')
    }
  }, [remoteEntry])

  useEffect(() => {
    async function startNewEntryPipeline(uri?: string, existingContent?: string) {
      if (!user?.id) {
        setError('User session lost. Please sign in again.')
        setIsProcessing(false)
        return
      }

      try {
        let fullTranscript = existingContent || ''

        if (!fullTranscript) {
          setLocalEntry({
            content: 'Transcribing your voice...',
            title: 'Processing...'
          })
          if (uri) {
            await aiService.transcribeAudioStream(uri, (chunk) => {
              fullTranscript += chunk
              setLocalEntry((prev: any) => ({...prev, content: fullTranscript}))
            })
          }
        } else {
          setLocalEntry({
            content: fullTranscript,
            title: 'Processing...'
          })
        }

        if (!fullTranscript.trim()) {
          throw new Error('Could not capture any speech. Try speaking louder.')
        }

        setLocalEntry((prev: any) => ({...prev, summary: 'AI is analyzing...'}))
        const formatted = await aiService.formatDiaryEntry(fullTranscript)

        const newEntry = await createEntryMutation.mutateAsync({
          user: user.id,
          title: formatted.title,
          content: formatted.content,
          summary: formatted.summary,
          mood: formatted.mood,
          mood_score: formatted.mood_score,
          sentiment: formatted.sentiment
        })

        if (uri) {
          setLocalEntry({...newEntry, audio_file: uri})
          await pocketbaseAudioService.uploadAudio(newEntry.id, uri)
        } else {
          setLocalEntry(newEntry)
        }

        const finalEntry = await diaryService.getEntry(newEntry.id)
        setLocalEntry(finalEntry)
        setEditedMood(finalEntry.mood || '')
        setEditedSentiment(finalEntry.sentiment || '')
        setEditedNotes(finalEntry.personal_notes || '')

        setIsProcessing(false)
      } catch (err: any) {
        console.error('EntryScreen Pipeline Error:', err)
        const isOnline = await syncService.isOnline()
        
        if (!isOnline && uri) {
          await syncService.addToQueue(uri)
          setError('You are offline. Your recording has been saved locally and will be uploaded when you reconnect.')
          setLocalEntry({
            title: 'Offline Recording',
            content: 'Audio saved securely on your device.',
            summary: 'Pending sync...'
          })
        } else {
          setError(err.message || 'An error occurred during processing.')
        }
        setIsProcessing(false)
      }
    }

    if (recordingUri || initialContent) {

      startNewEntryPipeline(recordingUri, initialContent)
    }
  }, [recordingUri, initialContent, user?.id])

  const audioUri = useMemo(() => {
    const rawFile = entry?.audio_file
    if (!rawFile) return null

    if (
      rawFile.startsWith('file://') ||
      rawFile.startsWith('content://') ||
      rawFile.startsWith('http')
    ) {
      return rawFile
    }

    // For local paths without file://
    if (rawFile.startsWith('/')) {
      return `file://${rawFile}`
    }

    try {
      return getFileUrl(entry as Record<string, unknown>, 'audio_file')
    } catch (e) {
      return null
    }
  }, [entry?.audio_file, entry?.id])

  const player = useAudioPlayer(audioUri)
  const status = useAudioPlayerStatus(player)

  async function togglePlayback() {
    if (!player) {
      Alert.alert('Error', 'Audio player not ready.')
      return
    }

    try {
      if (status.playing) {
        await player.pause()
      } else {
        // On some platforms, we might need to seek to 0 if finished
        if (status.duration > 0 && status.currentTime >= status.duration) {
          await player.seekTo(0)
        }
        await player.play()
      }
    } catch (error: any) {
      console.error('Playback control error:', error)
      Alert.alert('Playback failed', `Unable to play: ${error.message || 'Unknown error'}`)
    }
  }

  async function handleDelete() {
    if (!entry?.id) return

    Alert.alert(
      'Delete Entry',
      'Are you sure you want to delete this diary entry? This action cannot be undone.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteEntryMutation.mutate(entry.id, {
              onSuccess: () => navigation.goBack(),
              onError: () =>
                Alert.alert('Delete failed', 'Could not delete the entry. Please try again.')
            })
          }
        }
      ]
    )
  }

  async function handleSaveEdits() {
    if (!entry?.id) return

    updateEntryMutation.mutate(
      {
        id: entry.id,
        data: {
          mood: editedMood,
          sentiment: editedSentiment,
          personal_notes: editedNotes
        }
      },
      {
        onSuccess: () => setIsEditing(false),
        onError: () => Alert.alert('Update failed', 'Could not save your changes.')
      }
    )
  }

  const handleShare = async () => {
    try {
      await Share.share({
        title: entry?.title || 'Diary Entry',
        message: `Check out my AI Diary entry from today!\n\nTitle: ${entry?.title}\nSummary: ${entry?.summary}\nMood: ${entry?.mood}`
      })
    } catch (error) {
      console.error(error)
    }
  }

  const handleShareStory = async () => {
    try {
      const htmlContent = `
        <html>
          <head>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;700&display=swap');
              body {
                margin: 0;
                padding: 0;
                font-family: 'Outfit', sans-serif;
                background: linear-gradient(135deg, ${theme.colors.primary} 0%, ${theme.colors.accent} 100%);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
                color: white;
              }
              .card {
                background: rgba(255, 255, 255, 0.15);
                backdrop-filter: blur(20px);
                width: 80%;
                max-width: 400px;
                border-radius: 40px;
                padding: 40px;
                box-shadow: 0 20px 50px rgba(0,0,0,0.2);
                border: 1px solid rgba(255,255,255,0.3);
              }
              .mood-label {
                text-transform: uppercase;
                letter-spacing: 2px;
                font-size: 14px;
                font-weight: 700;
                opacity: 0.8;
                margin-bottom: 10px;
              }
              .title {
                font-size: 32px;
                font-weight: 700;
                margin-bottom: 24px;
                line-height: 1.2;
              }
              .summary {
                font-size: 20px;
                line-height: 1.5;
                opacity: 0.95;
                margin-bottom: 40px;
              }
              .footer {
                font-size: 16px;
                font-weight: 700;
                opacity: 0.6;
              }
              .app-name {
                margin-top: 40px;
                font-size: 18px;
                font-weight: 700;
              }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="mood-label">${entry?.mood || 'Neutral'} Vibes</div>
              <div class="title">${entry?.title || 'Daily Reflection'}</div>
              <div class="summary">${entry?.summary || 'No summary available.'}</div>
              <div class="footer">${new Date(entry?.created).toLocaleDateString()}</div>
            </div>
            <div class="app-name">AI Voice Diary</div>
          </body>
        </html>
      `

      const {uri} = await Print.printToFileAsync({
        html: htmlContent,
        width: 1080,
        height: 1920 // 9:16 aspect ratio
      })

      await Sharing.shareAsync(uri)
    } catch (error) {
      console.error(error)
      Alert.alert('Share Failed', 'Could not generate shareable story.')
    }
  }

  if (loading && !isProcessing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    )
  }

  if (error && !isProcessing) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text selectable={true} style={styles.sectionTitle}>
            {entry?.title || 'Diary entry'}
          </Text>
          {isProcessing && (
            <View style={styles.processingBadge}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={styles.processingText}>AI Processing...</Text>
            </View>
          )}
        </View>

        <TextInput
          editable={false}
          multiline={true}
          scrollEnabled={false}
          style={styles.entryText}
          value={entry?.content}
        />

        <View style={styles.summarySection}>
          <Text style={styles.summaryLabel}>AI Summary</Text>
          <TextInput
            editable={false}
            multiline={true}
            scrollEnabled={false}
            style={[styles.summaryText, !entry?.summary && styles.placeholderText]}
            value={entry?.summary || 'No summary available.'}
          />
        </View>

        {/* Metadata Grid */}
        <View style={styles.row}>
          <View style={[styles.infoCard, {flex: 1, marginRight: 12}]}>
            <Text style={styles.infoLabel}>Mood</Text>
            {isEditing ? (
              <TextInput
                style={styles.editInput}
                value={editedMood}
                onChangeText={setEditedMood}
                placeholder="How are you feeling?"
              />
            ) : (
              <Text selectable={true} style={styles.infoValue}>{entry?.mood || 'Neutral'}</Text>
            )}
          </View>
          <View style={[styles.infoCard, {flex: 1}]}>
            <Text style={styles.infoLabel}>Sentiment</Text>
            {isEditing ? (
              <TextInput
                style={styles.editInput}
                value={editedSentiment}
                onChangeText={setEditedSentiment}
                placeholder="Sentiment"
              />
            ) : (
              <Text selectable={true} style={styles.infoValue}>{entry?.sentiment || 'Not set'}</Text>
            )}
          </View>
        </View>

        {/* Personal Notes */}
        <View style={styles.notesSection}>
          <Text style={styles.infoLabel}>Personal Notes</Text>
          {isEditing ? (
            <TextInput
              style={[styles.editInput, styles.notesInput]}
              value={editedNotes}
              onChangeText={setEditedNotes}
              placeholder="Add your own thoughts here..."
              multiline
            />
          ) : (
            <TextInput
              editable={false}
              multiline={true}
              scrollEnabled={false}
              style={[styles.notesText, !entry?.personal_notes && styles.placeholderText]}
              value={entry?.personal_notes || 'No notes added yet.'}
            />
          )}
        </View>

        {audioUri && (
          <Pressable
            style={[styles.playButton, status.playing && styles.playingButton]}
            onPress={togglePlayback}
          >
            <Text style={styles.playText}>
              {status.playing ? 'Pause Recording' : 'Play Recording'}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        {isEditing ? (
          <View style={styles.editActionRow}>
            <Pressable
              onPress={() => setIsEditing(false)}
              style={[styles.actionButton, styles.cancelButton]}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSaveEdits}
              style={[styles.actionButton, styles.saveButtonLarge]}
            >
              <CheckIcon size={20} color="#FFF" />
              <Text style={styles.saveButtonText}>Save Changes</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.mainActionRow}>
            <Pressable
              onPress={() => setIsEditing(true)}
              style={[styles.actionButton, styles.editButtonLarge]}
            >
              <EditIcon size={20} color="#FFF" />
              <Text style={styles.editButtonText}>Edit Entry</Text>
            </Pressable>
            <Pressable onPress={handleShare} style={[styles.actionButton, styles.shareButtonSmall]}>
              <ShareIcon size={20} color={theme.colors.primary} />
            </Pressable>
            <Pressable onPress={handleShareStory} style={[styles.actionButton, styles.storyButton]}>
              <Text style={styles.storyButtonText}>Story</Text>
            </Pressable>
            <Pressable
              onPress={handleDelete}
              style={[styles.actionButton, styles.deleteButtonLarge]}
            >
              <TrashIcon size={22} color="#E53E3E" />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background
    },
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 60,
      paddingHorizontal: 16,
      paddingBottom: 8
    },
    backButtonTop: {
      padding: 8,
      marginLeft: -8
    },
    bottomActions: {
      paddingHorizontal: 24,
      paddingBottom: 34,
      paddingTop: 12,
      backgroundColor: theme.colors.background,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border
    },
    mainActionRow: {
      flexDirection: 'row',
      alignItems: 'center'
    },
    editActionRow: {
      flexDirection: 'row',
      alignItems: 'center'
    },
    actionButton: {
      height: 56,
      borderRadius: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center'
    },
    editButtonLarge: {
      flex: 2.5,
      backgroundColor: theme.colors.primary,
      justifyContent: 'center',
      marginRight: 10
    },
    editButtonText: {
      color: '#FFF',
      fontSize: 16,
      fontWeight: '700',
      marginLeft: 8
    },
    shareButtonSmall: {
      flex: 1,
      backgroundColor: theme.colors.primaryLight,
      justifyContent: 'center',
      marginRight: 10
    },
    storyButton: {
      flex: 1.5,
      backgroundColor: theme.colors.accent,
      justifyContent: 'center',
      marginRight: 10
    },
    storyButtonText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '700'
    },
    deleteButtonLarge: {
      flex: 1,
      backgroundColor: theme.colors.primaryLight,
      justifyContent: 'center'
    },
    saveButtonLarge: {
      flex: 2,
      backgroundColor: theme.colors.primary
    },
    saveButtonText: {
      color: '#FFF',
      fontSize: 16,
      fontWeight: '700',
      marginLeft: 8
    },
    cancelButton: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      marginRight: 12,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    cancelButtonText: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '600'
    },
    scrollView: {
      flex: 1
    },
    contentContainer: {
      paddingHorizontal: 24,
      paddingTop: 24,
      paddingBottom: 120
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      backgroundColor: theme.colors.background
    },
    loadingText: {
      marginTop: 12,
      color: theme.colors.muted,
      fontSize: 16
    },
    errorText: {
      color: theme.colors.moodLow,
      fontSize: 16,
      textAlign: 'center',
      marginBottom: 20,
      lineHeight: 24
    },
    backButton: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 12
    },
    backButtonText: {
      color: '#FFF',
      fontWeight: '700'
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 16
    },
    processingBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.primary + '20'
    },
    processingText: {
      marginLeft: 6,
      fontSize: 12,
      color: theme.colors.primary,
      fontWeight: '600'
    },
    sectionTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 28,
      fontWeight: '800',
      marginRight: 12
    },
    entryText: {
      color: theme.colors.text,
      fontSize: 17,
      lineHeight: 26,
      marginBottom: 24,
      paddingTop: 0,
      paddingBottom: 0,
      paddingLeft: 0,
      paddingRight: 0
    },
    summarySection: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    summaryLabel: {
      color: theme.colors.primary,
      fontSize: 13,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: 10
    },
    summaryText: {
      color: theme.colors.text,
      fontSize: 16,
      lineHeight: 24,
      paddingTop: 0,
      paddingBottom: 0,
      paddingLeft: 0,
      paddingRight: 0
    },
    placeholderText: {
      color: theme.colors.muted,
      fontStyle: 'italic'
    },
    row: {
      flexDirection: 'row',
      marginBottom: 12
    },
    infoCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    infoLabel: {
      color: theme.colors.muted,
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 4
    },
    infoValue: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '700',
      textTransform: 'capitalize'
    },
    editInput: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '600',
      padding: 0
    },
    notesSection: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    notesText: {
      color: theme.colors.text,
      fontSize: 15,
      lineHeight: 22,
      paddingTop: 0,
      paddingBottom: 0,
      paddingLeft: 0,
      paddingRight: 0
    },
    notesInput: {
      minHeight: 100,
      textAlignVertical: 'top'
    },
    playButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: 20,
      paddingVertical: 18,
      alignItems: 'center',
      shadowColor: theme.colors.primary,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 10
    },
    playingButton: {
      backgroundColor: theme.colors.surface,
      shadowColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    playText: {
      color: '#FFF',
      fontSize: 16,
      fontWeight: '700'
    }
  })
