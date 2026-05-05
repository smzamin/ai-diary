import React, {useEffect, useRef} from 'react'
import {View, Text, StyleSheet, Animated} from 'react-native'
import {useTheme} from '../contexts/ThemeContext'

interface WaveformPlaceholderProps {
  isRecording: boolean
  level?: number // -160 to 0 (dB)
}

export default function WaveformPlaceholder({isRecording, level = -160}: WaveformPlaceholderProps) {
  const {theme} = useTheme()
  const styles = createStyles(theme)

  // Normalize level to a scale of 0 to 1
  // -160 is silence, -30 is loud enough for max bar height
  const normalizedLevel = Math.max(0, Math.min(1, (level + 60) / 60))
  
  // Create 15 bars for a richer wave aesthetic
  const barsCount = 15
  const bars = useRef(Array.from({length: barsCount}, () => new Animated.Value(12))).current

  useEffect(() => {
    let isMounted = true

    const animateBar = (bar: Animated.Value, index: number) => {
      if (!isRecording || !isMounted) return

      // Dynamic heights with staggering:
      // Minimum height of 10, max height of 60.
      const baseHeight = 10
      const extraHeightRange = 35 + normalizedLevel * 15
      const targetHeight = baseHeight + (Math.random() * extraHeightRange)

      Animated.sequence([
        Animated.timing(bar, {
          toValue: targetHeight,
          duration: 180 + Math.random() * 120,
          useNativeDriver: false
        }),
        Animated.timing(bar, {
          toValue: 8 + Math.random() * 8,
          duration: 180 + Math.random() * 120,
          useNativeDriver: false
        })
      ]).start(() => {
        if (isRecording && isMounted) {
          animateBar(bar, index)
        }
      })
    }

    if (isRecording) {
      bars.forEach((bar, index) => {
        // Stagger the initial animation starts for a beautiful progressive wave effect
        setTimeout(() => {
          animateBar(bar, index)
        }, index * 45)
      })
    } else {
      // Cleanly stop any running loop and spring smoothly back to rest state
      bars.forEach((bar) => {
        bar.stopAnimation()
        Animated.spring(bar, {
          toValue: 12,
          useNativeDriver: false,
          tension: 100,
          friction: 12
        }).start()
      })
    }

    return () => {
      isMounted = false
      bars.forEach((bar) => bar.stopAnimation())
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

const createStyles = (theme: any) =>
  StyleSheet.create({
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
      elevation: 2,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    label: {
      color: theme.colors.muted,
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 20,
      letterSpacing: 0.5
    },
    waveform: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 80, // Expanded vertical bounding box to avoid overflow truncation
      paddingHorizontal: 8
    },
    bar: {
      width: 6, // Slightly thinner width for a sleeker high-fidelity style
      backgroundColor: theme.colors.primary,
      borderRadius: 3
    }
  })
