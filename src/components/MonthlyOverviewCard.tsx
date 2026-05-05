import React, {useMemo} from 'react'
import {View, Text, StyleSheet, Dimensions} from 'react-native'
import Svg, {Polyline} from 'react-native-svg'
import {useTheme} from '../contexts/ThemeContext'

const {width} = Dimensions.get('window')

interface MonthlyOverviewCardProps {
  entries: any[]
}

export default function MonthlyOverviewCard({entries}: MonthlyOverviewCardProps) {
  const {theme} = useTheme()
  const styles = createStyles(theme)

  const stats = useMemo(() => {
    if (entries.length === 0) return {avg: 0, trend: 'stable'}
    
    const scores = entries
      .filter(e => e.mood_score !== undefined)
      .slice(-7) // Last 7 entries
      .map(e => e.mood_score)
    
    if (scores.length === 0) return {avg: 0, trend: 'stable'}
    
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length
    
    // Simple trend logic
    const firstHalf = scores.slice(0, Math.floor(scores.length / 2))
    const secondHalf = scores.slice(Math.floor(scores.length / 2))
    const firstAvg = firstHalf.length ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length : avg
    const secondAvg = secondHalf.length ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : avg
    
    const trend = secondAvg > firstAvg + 0.5 ? 'improving' : secondAvg < firstAvg - 0.5 ? 'declining' : 'stable'
    
    // Generate graph points
    const points = scores.map((score, i) => {
      const x = (i / (scores.length - 1 || 1)) * (width - 80)
      const y = 40 - (score / 10) * 30
      return `${x},${y}`
    }).join(' ')

    return {avg, trend, points, count: scores.length}
  }, [entries])

  if (entries.length < 2) return null

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Month</Text>
        <View style={styles.trendBadge}>
          <Text style={styles.trendText}>{stats.trend}</Text>
        </View>
      </View>
      
      <View style={styles.statsRow}>
        <View>
          <Text style={styles.statLabel}>Avg Mood</Text>
          <Text style={styles.statValue}>{stats.avg.toFixed(1)}</Text>
        </View>
        <View style={styles.graphContainer}>
          <Svg height="40" width={width - 160}>
            <Polyline
              points={stats.points}
              fill="none"
              stroke={theme.colors.primary}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      </View>
      <Text style={styles.footerText}>Based on your last {stats.count} memories</Text>
    </View>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surface,
      padding: 16,
      borderRadius: 24,
      marginBottom: 24,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.05,
      shadowRadius: 12,
      elevation: 2
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16
    },
    title: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.text
    },
    trendBadge: {
      backgroundColor: theme.colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8
    },
    trendText: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.primary,
      textTransform: 'uppercase'
    },
    statsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between'
    },
    statLabel: {
      fontSize: 12,
      color: theme.colors.muted,
      marginBottom: 4
    },
    statValue: {
      fontSize: 24,
      fontWeight: '800',
      color: theme.colors.text
    },
    graphContainer: {
      marginLeft: 20
    },
    footerText: {
      fontSize: 10,
      color: theme.colors.muted,
      marginTop: 12,
      fontStyle: 'italic'
    }
  })
