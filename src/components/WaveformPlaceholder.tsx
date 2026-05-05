import React, {useEffect, useRef} from 'react'
import {View, Text, StyleSheet, Animated} from 'react-native'
import {theme} from '../styles/theme'

interface WaveformPlaceholderProps {
  isRecording: boolean
  level?: number // -160 to 0 (dB)
}

export default function WaveformPlaceholder({isRecording, level = -160}: WaveformPlaceholderProps) {
  // Normalize level to a scale of 0 to 1
  // -160 is silence, -30 is loud enough for max bar height
  const normalizedLevel = Math.max(0, Math.min(1, (level + 60) / 60))
  
  const bars = useRef([...Array(12)].map(() => new Animated.Value(0))).current

  useEffect(() => {
    if (isRecording) {
      // Randomly animate bars based on level
      bars.forEach((bar, index) => {
        const targetHeight = 10 + normalizedLevel * (Math.random() * 40 + 20)
        Animated.spring(bar, {
          toValue: targetHeight,
          useNativeDriver: false,
          tension: 40,
          friction: 4
        }).start()
      })
    } else {
      // Reset bars
      bars.forEach((bar) => {
        Animated.spring(bar, {
          toValue: 12,
          useNativeDriver: false
        }).start()
      })
    }
  }, [isRecording, normalizedLevel])

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {isRecording ? 'Capturing your thoughts...' : 'Voice Analysis ready'}
      </Text>
      <View style={styles.waveform}>
        {bars.map((bar, index) => (
          <Animated.View key={index} style={[styles.bar, {height: bar}]} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    padding: 24,
    borderRadius: 32,
    backgroundColor: theme.colors.surface,
    marginBottom: 32,
    shadowColor: theme.colors.primary,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2
  },
  label: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 20
  },
  waveform: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 60
  },
  bar: {
    width: 8,
    backgroundColor: theme.colors.primary,
    borderRadius: 4
  }
})
