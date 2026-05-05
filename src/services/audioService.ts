import {
  AudioModule,
  AudioQuality,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  AudioRecorder
} from 'expo-audio'

export type RecordingResult = {
  uri: string
  duration: number
}

export const audioService = {
  async requestPermissions() {
    const permission = await requestRecordingPermissionsAsync()
    return permission.granted
  },

  async prepareAudioMode() {
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      interruptionMode: 'doNotMix',
      shouldPlayInBackground: false
    })
  },

  async startRecording() {
    await this.prepareAudioMode()

    const recorder = new AudioModule.AudioRecorder({
      extension: '.wav',
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 128000,
      ios: {
        audioQuality: AudioQuality.HIGH,
        linearPCMBitDepth: 16,
        linearPCMIsBigEndian: false,
        linearPCMIsFloat: false
      },
      android: {
        outputFormat: 'mpeg4',
        audioEncoder: 'aac'
      },
      web: {}
    })

    // Prepare and start recording
    await recorder.prepareToRecordAsync()
    recorder.record()

    return recorder
  },

  async stopRecording(recorder: AudioRecorder): Promise<RecordingResult> {
    const status = recorder.getStatus()
    await recorder.stop()

    return {
      uri: recorder.uri ?? '',
      duration: status.durationMillis || 0
    }
  },

  async startRecordingStream(onChunk: (uri: string) => void): Promise<{
    stop: () => Promise<void>
  }> {
    let currentRecorder: AudioRecorder | null = null
    let isRecording = true

    const recordNextChunk = async () => {
      if (!isRecording) return

      try {
        // If we have an active recorder, stop it first to free resources
        if (currentRecorder) {
          const recorderToStop = currentRecorder
          currentRecorder = null // Prevent double-stopping
          const result = await this.stopRecording(recorderToStop)
          if (result.uri) {
            onChunk(result.uri)
          }
        }

        // Start a new recording
        if (isRecording) {
          currentRecorder = await this.startRecording()
        }
      } catch (e) {
        console.error('Error in recordNextChunk:', e)
      }
    }

    // Initial start
    try {
      currentRecorder = await this.startRecording()
    } catch (e) {
      console.error('Initial recording start failed:', e)
      isRecording = false
      throw e
    }

    const interval = setInterval(recordNextChunk, 4000) // 4 seconds for better chunk size

    return {
      stop: async () => {
        console.log('Stopping recording stream...')
        isRecording = false
        clearInterval(interval)
        if (currentRecorder) {
          const result = await this.stopRecording(currentRecorder)
          if (result.uri) {
            onChunk(result.uri)
          }
          currentRecorder = null
        }
      }
    }
  }
}
