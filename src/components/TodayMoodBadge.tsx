import React from 'react'
import {View, Text, StyleSheet} from 'react-native'
import {useTheme} from '../contexts/ThemeContext'

interface TodayMoodBadgeProps {
  mood?: string
  score?: number
}

export default function TodayMoodBadge({mood, score}: TodayMoodBadgeProps) {
  const {theme} = useTheme()
  const styles = createStyles(theme)

  const getMoodColor = (s?: number) => {
    if (s === undefined) return theme.colors.muted
    if (s >= 7) return theme.colors.moodGood
    if (s >= 4) return theme.colors.moodNeutral
    return theme.colors.moodLow
  }

  if (!mood) return null

  return (
    <View style={[styles.container, {backgroundColor: getMoodColor(score) + '20'}]}>
      <View style={[styles.dot, {backgroundColor: getMoodColor(score)}]} />
      <Text style={[styles.text, {color: getMoodColor(score)}]}>{mood}</Text>
    </View>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'transparent'
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6
    },
    text: {
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'capitalize'
    }
  })
