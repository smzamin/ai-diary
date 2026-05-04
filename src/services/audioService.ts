import { Audio } from 'expo-av';

export type RecordingResult = {
  uri: string;
  duration: number;
};

export const audioService = {
  async requestPermissions() {
    const permission = await Audio.requestPermissionsAsync();
    return permission.granted;
  },

  async prepareAudioMode() {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
      playThroughEarpieceAndroid: false,
    });
  },

  async startRecording() {
    await this.prepareAudioMode();

    const recording = new Audio.Recording();
    await recording.prepareToRecordAsync(Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY);
    await recording.startAsync();
    return recording;
  },

  async stopRecording(recording: Audio.Recording): Promise<RecordingResult> {
    await recording.stopAndUnloadAsync();
    const status = await recording.getStatusAsync();
    return {
      uri: recording.getURI() ?? '',
      duration: status.durationMillis || 0,
    };
  },
};
