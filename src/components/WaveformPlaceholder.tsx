import {View, Text, StyleSheet} from 'react-native'
import {theme} from '../styles/theme'

interface WaveformPlaceholderProps {
  isRecording: boolean
}

export default function WaveformPlaceholder({isRecording}: WaveformPlaceholderProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{isRecording ? 'Recording...' : 'Voice Analysis ready'}</Text>
      <View style={styles.waveform}>
        <View style={[styles.bar, {height: 18}]} />
        <View style={[styles.bar, {height: 30}]} />
        <View style={[styles.bar, {height: 22}]} />
        <View style={[styles.bar, {height: 28}]} />
        <View style={[styles.bar, {height: 16}]} />
        <View style={[styles.bar, {height: 24}]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    padding: 18,
    borderRadius: 24,
    backgroundColor: theme.colors.surface,
    marginBottom: 24
  },
  label: {
    color: theme.colors.muted,
    fontSize: 14,
    marginBottom: 14
  },
  waveform: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end'
  },
  bar: {
    width: 12,
    backgroundColor: theme.colors.primary,
    borderRadius: 6
  }
})
