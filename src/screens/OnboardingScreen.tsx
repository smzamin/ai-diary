import React, {useState, useRef} from 'react'
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  Animated,
  Pressable,
  Platform
} from 'react-native'
import {SafeAreaView} from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {useTheme} from '../contexts/ThemeContext'
import {routes} from '../constants/routes'
import {MicIcon, TimelineIcon, ShareIcon, CheckIcon, BellIcon} from '../components/Icons'
import {audioService} from '../services/audioService'
import * as Notifications from 'expo-notifications'

const {width, height} = Dimensions.get('window')

interface Slide {
  id: string
  title: string
  description: string
  Icon: React.FC<any>
  actionLabel?: string
  onAction?: () => Promise<void>
}

export default function OnboardingScreen({navigation}: any) {
  const {theme} = useTheme()
  const styles = createStyles(theme)
  const [currentIndex, setCurrentIndex] = useState(0)
  const scrollX = useRef(new Animated.Value(0)).current
  const slidesRef = useRef<FlatList>(null)

  const slides: Slide[] = [
    {
      id: '1',
      title: 'Welcome to AI Diary',
      description: 'Your voice, transformed into beautiful memories. Capture your day effortlessly.',
      Icon: MicIcon
    },
    {
      id: '2',
      title: 'AI Insights',
      description: 'Our AI transcribes, summarizes, and analyzes your mood to help you understand yourself better.',
      Icon: TimelineIcon
    },
    {
      id: '3',
      title: 'Voice Permissions',
      description: 'We need access to your microphone to record your stories. Your data is secure and private.',
      Icon: MicIcon,
      actionLabel: 'Enable Microphone',
      onAction: async () => {
        await audioService.requestPermissions()
      }
    },
    {
      id: '4',
      title: 'Daily Reminders',
      description: 'Consistency is key. Allow notifications to get a gentle reminder to reflect on your day.',
      Icon: BellIcon,
      actionLabel: 'Enable Notifications',
      onAction: async () => {
        const { status } = await Notifications.requestPermissionsAsync()
        if (status === 'granted') {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: "Time to reflect ✍️",
              body: "How was your day? Take a minute to record a voice entry in your diary.",
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: 20,
              minute: 0,
            },
          })
          await AsyncStorage.setItem('@reminders_enabled', 'true')
        }
      }
    },
    {
      id: '5',
      title: 'Ready to start?',
      description: 'Begin your journey of self-reflection today. Share your moments or keep them private.',
      Icon: CheckIcon,
      actionLabel: 'Get Started',
      onAction: async () => {
        await AsyncStorage.setItem('hasSeenOnboarding', 'true')
        navigation.replace(routes.HOME_TAB)
      }
    }
  ]

  const viewableItemsChanged = useRef(({viewableItems}: any) => {
    setCurrentIndex(viewableItems[0]?.index || 0)
  }).current

  const viewConfig = useRef({viewAreaCoveragePercentThreshold: 50}).current

  const getItemLayout = (_: any, index: number) => ({
    length: width,
    offset: width * index,
    index
  })

  const scrollTo = async () => {
    if (currentIndex < slides.length - 1) {
      const nextIndex = currentIndex + 1
      setCurrentIndex(nextIndex)
      slidesRef.current?.scrollToIndex({index: nextIndex, animated: true})
    } else {
      const slide = slides[currentIndex]
      if (slide.onAction) {
        await slide.onAction()
      }
    }
  }

  const renderSlide = ({item}: {item: Slide}) => (
    <View style={styles.slideContainer}>
      <View style={styles.iconContainer}>
        <item.Icon size={120} color={theme.colors.primary} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
      {item.actionLabel && (
        <Pressable style={styles.actionButton} onPress={item.onAction}>
          <Text style={styles.actionButtonText}>{item.actionLabel}</Text>
        </Pressable>
      )}
    </View>
  )

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={slides}
        renderItem={renderSlide}
        horizontal
        showsHorizontalScrollIndicator={false}
        pagingEnabled
        bounces={false}
        keyExtractor={(item) => item.id}
        onScroll={Animated.event([{nativeEvent: {contentOffset: {x: scrollX}}}], {
          useNativeDriver: false
        })}
        onViewableItemsChanged={viewableItemsChanged}
        viewabilityConfig={viewConfig}
        ref={slidesRef}
        getItemLayout={getItemLayout}
      />

      <View style={styles.footer}>
        <View style={styles.pagination}>
          {slides.map((_, i) => {
            const dotWidth = scrollX.interpolate({
              inputRange: [(i - 1) * width, i * width, (i + 1) * width],
              outputRange: [10, 20, 10],
              extrapolate: 'clamp'
            })
            const opacity = scrollX.interpolate({
              inputRange: [(i - 1) * width, i * width, (i + 1) * width],
              outputRange: [0.3, 1, 0.3],
              extrapolate: 'clamp'
            })
            return (
              <Animated.View
                key={i.toString()}
                style={[styles.dot, {width: dotWidth, opacity}]}
              />
            )
          })}
        </View>

        <Pressable style={styles.nextButton} onPress={scrollTo}>
          <Text style={styles.nextButtonText}>
            {currentIndex === slides.length - 1 ? 'Finish' : 'Next'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background
    },
    slideContainer: {
      width,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 40
    },
    iconContainer: {
      marginBottom: 60,
      width: 200,
      height: 200,
      borderRadius: 100,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: theme.colors.primary,
      shadowOffset: {width: 0, height: 10},
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 5
    },
    textContainer: {
      alignItems: 'center'
    },
    title: {
      fontSize: 28,
      fontWeight: '800',
      color: theme.colors.text,
      textAlign: 'center',
      marginBottom: 16
    },
    description: {
      fontSize: 16,
      color: theme.colors.muted,
      textAlign: 'center',
      lineHeight: 24,
      paddingHorizontal: 20
    },
    footer: {
      height: 120,
      justifyContent: 'space-between',
      paddingHorizontal: 40,
      flexDirection: 'row',
      alignItems: 'center'
    },
    pagination: {
      flexDirection: 'row',
      height: 64,
      alignItems: 'center'
    },
    dot: {
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.colors.primary,
      marginHorizontal: 4
    },
    nextButton: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 30,
      paddingVertical: 15,
      borderRadius: 30,
      shadowColor: theme.colors.primary,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4
    },
    nextButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700'
    },
    actionButton: {
      marginTop: 40,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.primary + '30'
    },
    actionButtonText: {
      color: theme.colors.primary,
      fontSize: 14,
      fontWeight: '600'
    }
  })
