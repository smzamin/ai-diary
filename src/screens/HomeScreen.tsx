import {useState, useMemo} from 'react'
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  ActivityIndicator,
  Alert,
  TextInput,
  ScrollView,
  RefreshControl
} from 'react-native'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import {routes} from '../constants/routes'
import {SearchIcon} from '../components/Icons'
import {theme as staticTheme} from '../styles/theme'
import {useAuth} from '../contexts/AuthContext'
import {useTheme} from '../contexts/ThemeContext'
import {getFileUrl} from '../services/pocketbase'
import ManageMoodsModal from '../components/ManageMoodsModal'
import {useDeleteEntry, useDiaryEntries} from '../hooks/useDiary'
import {useMoods} from '../hooks/useMoods'
import {useDiaryStore} from '../store/useDiaryStore'
import TodayMoodBadge from '../components/TodayMoodBadge'
import MonthlyOverviewCard from '../components/MonthlyOverviewCard'
import {useCategories} from '../hooks/useCategories'

type Props = NativeStackScreenProps<Record<string, object | undefined>, typeof routes.HOME>

type DiaryEntry = {
  id: string
  title?: string
  summary?: string
  created?: string
  mood?: string
}

export default function HomeScreen({navigation}: NativeStackScreenProps<any>) {
  const {user} = useAuth()
  const {theme} = useTheme()
  const styles = createStyles(theme)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeMood, setActiveMood] = useState<string | null>(null)
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [isManageMoodsVisible, setIsManageMoodsVisible] = useState(false)
  const displayName = typeof user?.name === 'string' ? user.name : 'friend'

  const entries = useDiaryStore((state) => state.entries)
  const {
    isLoading: isEntriesLoading,
    refetch: refetchEntries,
    isRefetching: isEntriesRefetching
  } = useDiaryEntries(user?.id as string)

  const {data: moods = [], isLoading: isMoodsLoading} = useMoods()
  const {data: categories = [], isLoading: isCategoriesLoading} = useCategories()
  const deleteEntryMutation = useDeleteEntry()

  const loading = isEntriesLoading || isMoodsLoading || isCategoriesLoading

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      const matchesSearch =
        !searchQuery ||
        entry.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entry.summary?.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesMood =
        !activeMood || (entry as any).mood?.toLowerCase() === activeMood.toLowerCase()

      const matchesCategory =
        !activeCategoryId || (entry as any).category === activeCategoryId

      return matchesSearch && matchesMood && matchesCategory
    })
  }, [entries, searchQuery, activeMood, activeCategoryId])

  const moodNames = ['All', ...Array.from(new Set(moods.map((m) => m.name)))]

  const todayEntry = useMemo(() => {
    const today = new Date().toISOString().split('T')[0]
    return entries.find((e) => e.created?.startsWith(today))
  }, [entries])

  const renderHeader = () => (
    <>
      <View style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>Welcome back,</Text>
          <Text style={styles.title}>{displayName}.</Text>
        </View>
        <TodayMoodBadge mood={todayEntry?.mood} score={todayEntry?.mood_score as any} />
      </View>

      <Pressable style={styles.mainCard} onPress={() => navigation.navigate(routes.RECORD)}>
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>How was your day?</Text>
          <Text style={styles.cardDescription}>
            Speak your thoughts and let AI weave them into your story.
          </Text>
          <View style={styles.recordBadge}>
            <Text style={styles.recordBadgeText}>Tap to Record</Text>
          </View>
        </View>
      </Pressable>
      
      <MonthlyOverviewCard entries={entries} />

      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <SearchIcon size={20} color={theme.colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search your memories..."
            placeholderTextColor={theme.colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.moodScroll}
          contentContainerStyle={styles.moodScrollContent}
        >
          {moodNames.map((mood) => (
            <Pressable
              key={mood}
              onPress={() => setActiveMood(mood === 'All' ? null : mood)}
              style={[
                styles.moodChip,
                (activeMood === mood || (mood === 'All' && !activeMood)) && styles.activeMoodChip
              ]}
            >
              <Text
                style={[
                  styles.moodChipText,
                  (activeMood === mood || (mood === 'All' && !activeMood)) &&
                    styles.activeMoodChipText
                ]}
              >
                {mood}
              </Text>
            </Pressable>
          ))}
          <Pressable
            style={[styles.moodChip, styles.manageMoodChip]}
            onPress={() => setIsManageMoodsVisible(true)}
          >
            <Text style={styles.manageMoodChipText}>+ Add</Text>
          </Pressable>
        </ScrollView>

        {/* Categories scroll filter */}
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
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionHeading}>Recent Entries</Text>
        <Pressable onPress={() => navigation.navigate(routes.TIMELINE)}>
          <Text style={styles.seeAll}>See All</Text>
        </Pressable>
      </View>
    </>
  )

  return (
    <View style={styles.container}>
      <FlatList
        data={loading ? [] : filteredEntries.slice(0, 5)}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={isEntriesRefetching}
            onRefresh={refetchEntries}
            tintColor={theme.colors.primary}
          />
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.loadingText}>Loading your story…</Text>
            </View>
          ) : entries.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No entries yet.</Text>
              <Text style={styles.emptyHint}>Your journey starts with your first voice note.</Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No matching entries found.</Text>
            </View>
          )
        }
        renderItem={({item}) => (
          <Pressable
            style={styles.entryCard}
            onPress={() => navigation.navigate(routes.ENTRY, {entryId: item.id})}
            onLongPress={() => {
              Alert.alert('Delete Entry', 'Do you want to delete this diary entry?', [
                {text: 'Cancel', style: 'cancel'},
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    deleteEntryMutation.mutate(item.id, {
                      onError: () => Alert.alert('Error', 'Could not delete entry.')
                    })
                  }
                }
              ])
            }}
          >
            <View style={styles.entryHeader}>
              <Text style={styles.entryTitle} numberOfLines={1}>
                {item.title || 'Untitled moment'}
              </Text>
              <Text style={styles.entryDate}>{new Date(item.created!).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.entryText} numberOfLines={2}>
              {item.summary || 'Processing your voice entry...'}
            </Text>
          </Pressable>
        )}
      />

      {/* Manage Moods Modal */}
      <ManageMoodsModal
        visible={isManageMoodsVisible}
        onClose={() => setIsManageMoodsVisible(false)}
        moods={moods}
      />
    </View>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      paddingHorizontal: 24,
      paddingTop: 60,
      backgroundColor: theme.colors.background
    },
    header: {
      marginBottom: 32
    },
    welcomeText: {
      color: theme.colors.muted,
      fontSize: 18,
      fontWeight: '500'
    },
    title: {
      color: theme.colors.text,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -0.5
    },
    mainCard: {
      backgroundColor: theme.colors.primary,
      padding: 28,
      borderRadius: 32,
      marginBottom: 32,
      shadowColor: theme.colors.primary,
      shadowOffset: {width: 0, height: 10},
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 8
    },
    cardContent: {
      alignItems: 'flex-start'
    },
    cardTitle: {
      color: '#FFF',
      fontSize: 22,
      fontWeight: '800',
      marginBottom: 10
    },
    cardDescription: {
      color: 'rgba(255,255,255,0.8)',
      fontSize: 15,
      lineHeight: 22,
      marginBottom: 20
    },
    recordBadge: {
      backgroundColor: 'rgba(255,255,255,0.2)',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 12
    },
    recordBadgeText: {
      color: '#FFF',
      fontWeight: '700',
      fontSize: 14
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16
    },
    sectionHeading: {
      color: theme.colors.text,
      fontSize: 20,
      fontWeight: '800'
    },
    seeAll: {
      color: theme.colors.primary,
      fontSize: 14,
      fontWeight: '700'
    },
    loadingContainer: {
      paddingVertical: 40,
      alignItems: 'center'
    },
    loadingText: {
      color: theme.colors.muted,
      fontSize: 15,
      marginTop: 12
    },
    emptyContainer: {
      paddingVertical: 60,
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderStyle: 'dashed'
    },
    emptyText: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '700',
      marginBottom: 4
    },
    emptyHint: {
      color: theme.colors.muted,
      fontSize: 14
    },
    entryCard: {
      marginBottom: 16,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.colors.border,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2
    },
    entryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8
    },
    entryTitle: {
      color: theme.colors.text,
      fontSize: 17,
      fontWeight: '700',
      flex: 1,
      marginRight: 10
    },
    entryDate: {
      color: theme.colors.muted,
      fontSize: 12,
      fontWeight: '600'
    },
    entryText: {
      color: theme.colors.muted,
      fontSize: 14,
      lineHeight: 20
    },
    searchSection: {
      marginBottom: 24
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 52,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 16
    },
    searchInput: {
      flex: 1,
      marginLeft: 12,
      color: theme.colors.text,
      fontSize: 16,
      paddingVertical: 0
    },
    moodScroll: {
      marginHorizontal: -24
    },
    moodScrollContent: {
      paddingHorizontal: 24
    },
    moodChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: theme.colors.surface,
      marginRight: 8,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    manageMoodChip: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary
    },
    activeMoodChip: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary
    },
    moodChipText: {
      color: theme.colors.text,
      fontSize: 14,
      fontWeight: '600'
    },
    manageMoodChipText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '600'
    },
    activeMoodChipText: {
      color: '#FFF'
    },
    categoryScroll: {
      marginHorizontal: -24,
      marginTop: 12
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
