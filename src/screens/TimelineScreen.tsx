import {useEffect, useMemo, useState, useCallback, useRef} from 'react'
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
import * as Sharing from 'expo-sharing'
import ViewShot from 'react-native-view-shot'
import InstagramStoryTemplate from '../components/InstagramStoryTemplate'
import {useCategories} from '../hooks/useCategories'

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
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const viewShotRef = useRef<ViewShot>(null)

  const {
    data: rawEntries = [],
    isLoading: isEntriesLoading,
    refetch: refetchTimeline,
    isRefetching
  } = useDiaryEntries(user?.id as string)

  const {data: categories = [], isLoading: isCategoriesLoading} = useCategories()
  const loading = isEntriesLoading || isCategoriesLoading
  const deleteEntryMutation = useDeleteEntry()

  const entries = useMemo(() => {
    let list = (rawEntries as TimelineEntry[])
    if (activeCategoryId) {
      list = list.filter((e: any) => e.category === activeCategoryId)
    }
    return list.sort(
      (a, b) => new Date(a.created!).getTime() - new Date(b.created!).getTime()
    )
  }, [rawEntries, activeCategoryId])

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

  const insights = useMemo(() => {
    if (stats.count < 3) return null

    const monthEntries = entries.filter((e) => {
      const d = new Date(e.created!)
      return (
        d.getMonth() === selectedMonth.getMonth() && d.getFullYear() === selectedMonth.getFullYear()
      )
    })

    // Most frequent mood
    const moodCounts: Record<string, number> = {}
    monthEntries.forEach((e) => {
      if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1
    })
    const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown'

    // Volatility (variance)
    const variance =
      monthEntries.reduce((sum, e) => sum + Math.pow((e.mood_score ?? 5) - stats.avg, 2), 0) /
      stats.count
    const isStable = variance < 1

    // Simple prediction
    const recentScores = monthEntries.slice(-5).map((e) => e.mood_score ?? 5)
    const isImproving = recentScores[recentScores.length - 1] > recentScores[0]

    return {
      dominantMood,
      isStable,
      isImproving,
      prediction: isImproving
        ? 'Your mood is on an upward trend. Expect a positive week ahead!'
        : 'You have been reflecting a lot lately. Taking some extra time for rest might be beneficial.'
    }
  }, [entries, selectedMonth, stats])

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

    try {
      if (viewShotRef.current?.capture) {
        const uri = await viewShotRef.current.capture()
        await Sharing.shareAsync(uri, {
          dialogTitle: 'Share your Monthly Reflection',
          mimeType: 'image/jpeg'
        })
      } else {
        // Fallback to text
        const reflectionText = `✨ My Monthly Reflection\n\nThis month, I shared ${stats.count} moments. My energy has been ${stats.avg >= 7 ? 'vibrant and uplifting' : stats.avg >= 4 ? 'steady and balanced' : 'deeply reflective'}.\n\nShared via AI Voice Diary`
        await Share.share({message: reflectionText})
      }
    } catch (error: any) {
      Alert.alert('Error sharing', error.message)
    }
  }

  return (
    <>
      <InstagramStoryTemplate 
        ref={viewShotRef}
        theme={theme}
        stats={stats}
        month={selectedMonth.toLocaleString('default', {month: 'long'})}
        dominantMood={insights?.dominantMood || 'Unknown'}
      />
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

      {/* Category Horizontal Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryScrollContent}
      >
        <Pressable
          onPress={() => setActiveCategoryId(null)}
          style={[
            styles.categoryChip,
            !activeCategoryId && styles.activeCategoryChip
          ]}
        >
          <Text
            style={[
              styles.categoryChipText,
              !activeCategoryId && styles.activeCategoryChipText
            ]}
          >
            All Categories
          </Text>
        </Pressable>

        {categories.map((cat: any) => (
          <Pressable
            key={cat.id}
            onPress={() => setActiveCategoryId(cat.id)}
            style={[
              styles.categoryChip,
              activeCategoryId === cat.id && styles.activeCategoryChip
            ]}
          >
            <Text
              style={[
                styles.categoryChipText,
                activeCategoryId === cat.id && styles.activeCategoryChipText
              ]}
            >
              {cat.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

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
              <Text style={styles.noDataText}>Record more entries to see your emotional flow.</Text>
            )}
          </View>

          {/* AI Insights Section */}
          {insights && (
            <View style={styles.insightsCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>AI Insights</Text>
                <View style={styles.aiBadge}>
                  <Text style={styles.aiBadgeText}>BETA</Text>
                </View>
              </View>
              
              <View style={styles.insightItem}>
                <View style={styles.insightIconContainer}>
                  <Text style={styles.insightIcon}>✨</Text>
                </View>
                <View style={styles.insightContent}>
                  <Text style={styles.insightLabel}>Dominant Vibe</Text>
                  <Text style={styles.insightValue}>
                    You've been feeling mostly <Text style={{color: theme.colors.primary, fontWeight: '700'}}>{insights.dominantMood}</Text> this month.
                  </Text>
                </View>
              </View>

              <View style={styles.insightItem}>
                <View style={styles.insightIconContainer}>
                  <Text style={styles.insightIcon}>📈</Text>
                </View>
                <View style={styles.insightContent}>
                  <Text style={styles.insightLabel}>Mood Stability</Text>
                  <Text style={styles.insightValue}>
                    {insights.isStable 
                      ? 'Your emotional patterns are very stable right now.' 
                      : 'You are experiencing a wide range of emotions lately.'}
                  </Text>
                </View>
              </View>

              <View style={styles.predictionBox}>
                <Text style={styles.predictionTitle}>Mood Projection</Text>
                <Text style={styles.predictionText}>{insights.prediction}</Text>
              </View>
            </View>
          )}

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
    </>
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
    insightsCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    aiBadge: {
      backgroundColor: theme.colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      marginLeft: 8
    },
    aiBadgeText: {
      color: theme.colors.primary,
      fontSize: 9,
      fontWeight: '800'
    },
    insightItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16
    },
    insightIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12
    },
    insightIcon: {
      fontSize: 18
    },
    insightContent: {
      flex: 1
    },
    insightLabel: {
      fontSize: 11,
      color: theme.colors.muted,
      fontWeight: '600'
    },
    insightValue: {
      fontSize: 13,
      color: theme.colors.text,
      lineHeight: 18
    },
    predictionBox: {
      marginTop: 20,
      padding: 16,
      backgroundColor: theme.colors.background,
      borderRadius: 16,
      borderLeftWidth: 4,
      borderLeftColor: theme.colors.primary
    },
    predictionTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.colors.primary,
      marginBottom: 4
    },
    predictionText: {
      fontSize: 12,
      color: theme.colors.text,
      lineHeight: 18,
      fontStyle: 'italic'
    },
    noDataText: {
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
    },
    categoryScroll: {
      marginHorizontal: -24,
      marginTop: 8,
      marginBottom: 16
    },
    categoryScrollContent: {
      paddingHorizontal: 24
    },
    categoryChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: theme.colors.surface,
      marginRight: 8,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    activeCategoryChip: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary
    },
    categoryChipText: {
      color: theme.colors.text,
      fontSize: 14,
      fontWeight: '600'
    },
    activeCategoryChipText: {
      color: '#FFF'
    }
  })
