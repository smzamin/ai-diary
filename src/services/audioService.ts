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

  async startRecordingStream(
    onChunk: (uri: string) => void,
    onLevel?: (level: number) => void
  ): Promise<{
    stop: () => Promise<void>
  }> {
    let currentRecorder: AudioRecorder | null = null
    let isRecording = true
    let levelInterval: ReturnType<typeof setInterval> | null = null

    const recordNextChunk = async () => {
      if (!isRecording) return

      try {
        if (currentRecorder) {
          const recorderToStop = currentRecorder
          currentRecorder = null
          const result = await this.stopRecording(recorderToStop)
          if (result.uri) {
            onChunk(result.uri)
          }
        }

        if (isRecording) {
          currentRecorder = await this.startRecording()
          // Re-setup polling for the new recorder
          setupLevelPolling()
        }
      } catch (e) {
        console.error('Error in recordNextChunk:', e)
      }
    }

    const setupLevelPolling = () => {
      if (levelInterval) clearInterval(levelInterval)
      if (!onLevel) return

      levelInterval = setInterval(() => {
        if (currentRecorder && isRecording) {
          try {
            const status = currentRecorder.getStatus()
            if (status.metering !== undefined) {
              onLevel(status.metering)
            }
          } catch (e) {
            // Ignore status check errors during transitions
          }
        }
      }, 100)
    }

    // Initial start
    try {
      currentRecorder = await this.startRecording()
      setupLevelPolling()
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
        if (levelInterval) clearInterval(levelInterval)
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
