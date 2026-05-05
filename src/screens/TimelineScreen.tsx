import {useEffect, useMemo, useState, useCallback} from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Share,
  Pressable,
  Dimensions,
  RefreshControl
} from 'react-native'
import Svg, {Polyline, Circle, Line} from 'react-native-svg'
import {useAuth} from '../contexts/AuthContext'
import {useTheme} from '../contexts/ThemeContext'
import {useDiaryEntries, useDeleteEntry} from '../hooks/useDiary'

function formatDate(dateString?: string) {
  if (!dateString) return 'Unknown date'
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric'
  }).format(date)
}

function createMoodColor(theme: any) {
  return (score?: number) => {
    if (score === undefined) return theme.colors.muted
    if (score >= 7) return theme.colors.moodGood
    if (score >= 4) return theme.colors.moodNeutral
    return theme.colors.moodLow
  }
}

const {width} = Dimensions.get('window')

type TimelineEntry = {
  id: string
  mood?: string
  mood_score?: number
  created?: string
  title?: string
  summary?: string
}

export default function TimelineScreen({navigation}: any) {
  const {user} = useAuth()
  const {theme} = useTheme()
  const styles = useMemo(() => createStyles(theme), [theme])
  const moodColor = useMemo(() => createMoodColor(theme), [theme])
  const [selectedMonth, setSelectedMonth] = useState(new Date())

  const {
    data: rawEntries = [],
    isLoading: loading,
    refetch: refetchTimeline,
    isRefetching
  } = useDiaryEntries(user?.id as string)

  const entries = useMemo(() => {
    return (rawEntries as TimelineEntry[]).sort(
      (a, b) => new Date(a.created!).getTime() - new Date(b.created!).getTime()
    )
  }, [rawEntries])

  const stats = useMemo(() => {
    if (entries.length === 0) return {avg: 0, trend: 'stable', count: 0, highest: 0, lowest: 0}
    const monthEntries = entries.filter((e) => {
      const d = new Date(e.created!)
      return (
        d.getMonth() === selectedMonth.getMonth() && d.getFullYear() === selectedMonth.getFullYear()
      )
    })

    if (monthEntries.length === 0) return {avg: 0, trend: 'none', count: 0, highest: 0, lowest: 0}

    const avg =
      monthEntries.reduce((sum, entry) => sum + (entry.mood_score ?? 5), 0) / monthEntries.length
    const scores = monthEntries.map((e) => e.mood_score ?? 5)
    const highest = Math.max(...scores)
    const lowest = Math.min(...scores)

    return {avg, count: monthEntries.length, highest, lowest}
  }, [entries, selectedMonth])

  // Calendar logic
  const calendarDays = useMemo(() => {
    const year = selectedMonth.getFullYear()
    const month = selectedMonth.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const days = []
    // Padding for first week
    for (let i = 0; i < firstDay; i++) {
      days.push({day: null, entry: null})
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
      const entry = entries.find((e) => e.created?.startsWith(dateStr))
      days.push({day: i, entry})
    }

    return days
  }, [entries, selectedMonth])

  // SVG Graph logic
  const graphData = useMemo(() => {
    if (entries.length < 2) return null
    const recentEntries = entries.slice(-10) // Last 10 entries for better trend
    const padding = 20
    const graphWidth = width - 48 - padding * 2
    const graphHeight = 80

    const points = recentEntries
      .map((entry, index) => {
        const x = padding + index * (graphWidth / (recentEntries.length - 1))
        const y = graphHeight - ((entry.mood_score ?? 5) / 10) * graphHeight
        return `${x},${y}`
      })
      .join(' ')

    const coordPoints = recentEntries.map((entry, index) => {
      return {
        x: padding + index * (graphWidth / (recentEntries.length - 1)),
        y: graphHeight - ((entry.mood_score ?? 5) / 10) * graphHeight,
        score: entry.mood_score ?? 5,
        id: entry.id
      }
    })

    return {points, coordPoints, graphHeight, padding}
  }, [entries])

  const handleShare = async () => {
    if (entries.length === 0) {
      Alert.alert('No reflections to share', 'Record a few thoughts first!')
      return
    }

    const reflectionText = `✨ My Monthly Reflection\n\nThis month, I shared ${stats.count} moments. My energy has been ${stats.avg >= 7 ? 'vibrant and uplifting' : stats.avg >= 4 ? 'steady and balanced' : 'deeply reflective'}.\n\nShared via AI Voice Diary`

    try {
      await Share.share({
        message: reflectionText
      })
    } catch (error: any) {
      Alert.alert('Error sharing', error.message)
    }
  }

  const deleteEntryMutation = useDeleteEntry()

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={refetchTimeline}
          tintColor={theme.colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={{flex: 1}}>
          <Text style={styles.header}>Timeline</Text>
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => {
                const next = new Date(selectedMonth)
                next.setMonth(next.getMonth() - 1)
                setSelectedMonth(next)
              }}
              style={styles.navButton}
            >
              <Text style={styles.navText}>←</Text>
            </Pressable>
            <Text style={styles.subheader}>
              {selectedMonth.toLocaleString('default', {
                month: 'long',
                year: 'numeric'
              })}
            </Text>
            <Pressable
              onPress={() => {
                const next = new Date(selectedMonth)
                next.setMonth(next.getMonth() + 1)
                setSelectedMonth(next)
              }}
              style={styles.navButton}
            >
              <Text style={styles.navText}>→</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.avgBadge}>
          <Text style={styles.avgValue}>{stats.avg.toFixed(1)}</Text>
          <Text style={styles.avgLabel}>SCORE</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loading} />
      ) : (
        <>
          {/* Calendar View */}
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <Text key={i} style={styles.dayOfWeek}>
                  {d}
                </Text>
              ))}
            </View>
            <View style={styles.calendarGrid}>
              {calendarDays.map((item, i) => (
                <View key={i} style={styles.dayCell}>
                  {item.day && (
                    <Pressable
                      style={[
                        styles.dayCircle,
                        item.entry && {
                          backgroundColor: moodColor(item.entry.mood_score) + '20',
                          borderColor: moodColor(item.entry.mood_score)
                        }
                      ]}
                      onPress={() =>
                        item.entry && navigation.navigate('Entry', {entryId: item.entry.id})
                      }
                    >
                      <Text
                        style={[
                          styles.dayText,
                          item.entry && {
                            color: moodColor(item.entry.mood_score),
                            fontWeight: '700'
                          }
                        ]}
                      >
                        {item.day}
                      </Text>
                      {item.entry && (
                        <View
                          style={[
                            styles.dot,
                            {
                              backgroundColor: moodColor(item.entry.mood_score)
                            }
                          ]}
                        />
                      )}
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </View>

          {/* Graph Section */}
          <View style={styles.graphCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Emotional Flow</Text>
              <Text style={styles.cardSubtitle}>Last 10 entries</Text>
            </View>
            {graphData ? (
              <View style={styles.graphContainer}>
                <Svg height="100" width={width - 48}>
                  {/* Subtle Grid Lines */}
                  {[0, 0.5, 1].map((p, i) => (
                    <Line
                      key={i}
                      x1="20"
                      y1={p * 80}
                      x2={width - 48 - 20}
                      y2={p * 80}
                      stroke={theme.colors.border}
                      strokeWidth="1"
                      strokeDasharray="4,4"
                      opacity={0.5}
                    />
                  ))}

                  <Polyline
                    points={graphData.points}
                    fill="none"
                    stroke={theme.colors.primary}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {graphData.coordPoints.map((p, i) => (
                    <Circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r="6"
                      fill="#FFF"
                      stroke={theme.colors.primary}
                      strokeWidth="3"
                      onPress={() => navigation.navigate('Entry', {entryId: p.id})}
                    />
                  ))}
                </Svg>
              </View>
            ) : (
              <Text style={styles.insufficientText}>Keep recording to see your trend.</Text>
            )}
          </View>

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.count}</Text>
              <Text style={styles.statLabel}>Entries</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, {color: theme.colors.moodGood}]}>
                {stats.highest || '-'}
              </Text>
              <Text style={styles.statLabel}>Peak</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, {color: theme.colors.moodLow}]}>
                {stats.lowest || '-'}
              </Text>
              <Text style={styles.statLabel}>Low</Text>
            </View>
          </View>

          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <View style={{flex: 1, flexDirection: 'row', alignItems: 'center'}}>
                <Text style={styles.insightEmoji}>✨</Text>
                <Text style={styles.insightTitle}>Monthly Reflection</Text>
              </View>
              <Pressable style={styles.shareButton} onPress={handleShare}>
                <Text style={styles.shareText}>Share</Text>
              </Pressable>
            </View>
            <Text style={styles.insightText}>
              {entries.length > 0
                ? `This month, you've shared ${stats.count} moments. Your energy has been ${stats.avg >= 7 ? 'vibrant and uplifting' : stats.avg >= 4 ? 'steady and balanced' : 'deeply reflective'}. Your highest point was a ${stats.highest}/10.`
                : 'Your emotional journey starts here. Record a thought today to begin your monthly reflection.'}
            </Text>
          </View>

          <Text style={styles.sectionHeading}>Recent History</Text>
          <View style={styles.listContainer}>
            {entries
              .slice()
              .reverse()
              .slice(0, 10)
              .map((entry) => (
                <Pressable
                  key={entry.id}
                  style={styles.timelineItem}
                  onPress={() => navigation.navigate('Entry', {entryId: entry.id})}
                  onLongPress={() => {
                    Alert.alert('Delete Entry', 'Do you want to delete this diary entry?', [
                      {text: 'Cancel', style: 'cancel'},
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => {
                          deleteEntryMutation.mutate(entry.id, {
                            onError: () => Alert.alert('Error', 'Could not delete entry.')
                          })
                        }
                      }
                    ])
                  }}
                >
                  <View style={[styles.moodDot, {backgroundColor: moodColor(entry.mood_score)}]} />
                  <View style={styles.entryMain}>
                    <View style={styles.entryHeader}>
                      <Text style={styles.entryDate}>{formatDate(entry.created)}</Text>
                      <Text style={[styles.entryMoodText, {color: moodColor(entry.mood_score)}]}>
                        {entry.mood || 'neutral'}
                      </Text>
                    </View>
                    <Text style={styles.entryTitle} numberOfLines={1}>
                      {entry.title || 'Untitled entry'}
                    </Text>
                    {entry.summary && (
                      <Text style={styles.entrySummary} numberOfLines={1}>
                        {entry.summary}
                      </Text>
                    )}
                  </View>
                </Pressable>
              ))}
          </View>
        </>
      )}
    </ScrollView>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background
    },
    contentContainer: {
      padding: 24,
      paddingBottom: 40
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 24
    },
    header: {
      color: theme.colors.text,
      fontSize: 28,
      fontWeight: '800'
    },
    subheader: {
      color: theme.colors.muted,
      fontSize: 16,
      marginHorizontal: 8
    },
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 4
    },
    navButton: {
      padding: 8,
      backgroundColor: theme.colors.surface,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    navText: {
      fontSize: 14,
      color: theme.colors.text,
      fontWeight: '700'
    },
    avgBadge: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 16,
      alignItems: 'center'
    },
    avgValue: {
      color: '#FFF',
      fontSize: 18,
      fontWeight: '800'
    },
    avgLabel: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 10,
      fontWeight: '700'
    },
    loading: {
      marginTop: 40
    },
    calendarCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      padding: 16,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    calendarHeader: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginBottom: 10
    },
    dayOfWeek: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.muted,
      width: (width - 48 - 32) / 7,
      textAlign: 'center'
    },
    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap'
    },
    dayCell: {
      width: (width - 48 - 32) / 7,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4
    },
    dayCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent'
    },
    dayText: {
      fontSize: 12,
      color: theme.colors.text,
      fontWeight: '500'
    },
    dot: {
      width: 3,
      height: 3,
      borderRadius: 1.5,
      position: 'absolute',
      bottom: 4
    },
    graphCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    cardHeader: {
      marginBottom: 16
    },
    cardTitle: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '700'
    },
    cardSubtitle: {
      color: theme.colors.muted,
      fontSize: 11,
      fontWeight: '500'
    },
    graphContainer: {
      alignItems: 'center'
    },
    statsGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20
    },
    statBox: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 16,
      width: (width - 48 - 24) / 3,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    statValue: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.colors.text
    },
    statLabel: {
      fontSize: 10,
      color: theme.colors.muted,
      fontWeight: '700',
      marginTop: 2,
      textTransform: 'uppercase'
    },
    insufficientText: {
      color: theme.colors.muted,
      textAlign: 'center',
      fontStyle: 'italic',
      paddingVertical: 20
    },
    insightCard: {
      backgroundColor: theme.colors.primaryLight,
      borderRadius: 24,
      padding: 20,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    insightHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8
    },
    insightEmoji: {
      fontSize: 18,
      marginRight: 8
    },
    insightTitle: {
      color: theme.colors.primary,
      fontSize: 15,
      fontWeight: '800'
    },
    insightText: {
      color: theme.colors.text,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: '500',
      opacity: 0.8
    },
    shareButton: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8
    },
    shareText: {
      color: '#FFF',
      fontSize: 11,
      fontWeight: '700'
    },
    sectionHeading: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.colors.text,
      marginBottom: 16
    },
    listContainer: {
      marginBottom: 24
    },
    timelineItem: {
      flexDirection: 'row',
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    moodDot: {
      width: 4,
      borderRadius: 2,
      marginRight: 16
    },
    entryMain: {
      flex: 1
    },
    entryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4
    },
    entryDate: {
      color: theme.colors.muted,
      fontSize: 11,
      fontWeight: '600'
    },
    entryMoodText: {
      fontSize: 10,
      fontWeight: '800',
      textTransform: 'uppercase'
    },
    entryTitle: {
      color: theme.colors.text,
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 2
    },
    entrySummary: {
      color: theme.colors.muted,
      fontSize: 12,
      lineHeight: 16
    }
  })
