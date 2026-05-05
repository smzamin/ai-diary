import React, {forwardRef} from 'react'
import {View, Text, StyleSheet, Dimensions, ImageBackground} from 'react-native'
import Svg, {Path} from 'react-native-svg'
import ViewShot from 'react-native-view-shot'

const {width} = Dimensions.get('window')
// Instagram Story aspect ratio is usually 9:16
const storyWidth = width
const storyHeight = width * (16 / 9)

interface InstagramStoryTemplateProps {
  stats: {
    count: number
    avg: number
    highest: number
  }
  month: string
  dominantMood: string
  theme: any
}

const InstagramStoryTemplate = forwardRef<ViewShot, InstagramStoryTemplateProps>(
  ({stats, month, dominantMood, theme}, ref) => {
    // Generate a beautiful gradient background or use theme colors
    const bgColor = theme.colors.background
    const textColor = theme.colors.text
    const primaryColor = theme.colors.primary

    const getEnergyVibe = (avg: number) => {
      if (avg >= 7) return 'Vibrant & Uplifting ✨'
      if (avg >= 4) return 'Steady & Balanced 🌿'
      return 'Deeply Reflective 🌙'
    }

    return (
      <View style={styles.hiddenContainer}>
        <ViewShot
          ref={ref}
          options={{format: 'jpg', quality: 0.9}}
          style={[styles.storyContainer, {backgroundColor: bgColor}]}
        >
          {/* Decorative Elements */}
          <Svg width={storyWidth} height={storyHeight} style={StyleSheet.absoluteFill}>
            <Path
              d={`M0 0 L${storyWidth} 0 L${storyWidth} ${storyHeight * 0.3} Q${storyWidth * 0.5} ${storyHeight * 0.5} 0 ${storyHeight * 0.3} Z`}
              fill={primaryColor}
              opacity={0.1}
            />
            <Path
              d={`M0 ${storyHeight} L${storyWidth} ${storyHeight} L${storyWidth} ${storyHeight * 0.8} Q${storyWidth * 0.5} ${storyHeight * 0.6} 0 ${storyHeight * 0.8} Z`}
              fill={theme.colors.moodGood || '#10B981'}
              opacity={0.05}
            />
          </Svg>

          <View style={styles.content}>
            <Text style={[styles.appBranding, {color: primaryColor}]}>AI Voice Diary</Text>
            
            <View style={styles.header}>
              <Text style={[styles.monthText, {color: theme.colors.muted}]}>{month} Reflection</Text>
              <Text style={[styles.vibeText, {color: textColor}]}>{getEnergyVibe(stats.avg)}</Text>
            </View>

            <View style={styles.statsGrid}>
              <View style={[styles.statBox, {borderColor: theme.colors.border}]}>
                <Text style={[styles.statValue, {color: primaryColor}]}>{stats.count}</Text>
                <Text style={[styles.statLabel, {color: theme.colors.muted}]}>Moments</Text>
              </View>
              
              <View style={[styles.statBox, {borderColor: theme.colors.border}]}>
                <Text style={[styles.statValue, {color: theme.colors.moodGood || '#10B981'}]}>{stats.highest}</Text>
                <Text style={[styles.statLabel, {color: theme.colors.muted}]}>Peak Score</Text>
              </View>

              <View style={[styles.statBox, {borderColor: theme.colors.border, width: '100%'}]}>
                <Text style={[styles.statValue, {color: textColor}]}>{dominantMood}</Text>
                <Text style={[styles.statLabel, {color: theme.colors.muted}]}>Dominant Mood</Text>
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={[styles.footerText, {color: theme.colors.muted}]}>What's your story?</Text>
            </View>
          </View>
        </ViewShot>
      </View>
    )
  }
)

const styles = StyleSheet.create({
  hiddenContainer: {
    position: 'absolute',
    left: -9999, // Render off-screen
    top: 0
  },
  storyContainer: {
    width: storyWidth,
    height: storyHeight,
    overflow: 'hidden'
  },
  content: {
    flex: 1,
    padding: 40,
    justifyContent: 'space-between'
  },
  appBranding: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginTop: 20
  },
  header: {
    alignItems: 'center',
    marginTop: 40
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 3
  },
  vibeText: {
    fontSize: 36,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 44
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 16
  },
  statBox: {
    width: '47%',
    aspectRatio: 1,
    borderWidth: 1,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)'
  },
  statValue: {
    fontSize: 48,
    fontWeight: '800',
    marginBottom: 4
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1
  },
  footer: {
    alignItems: 'center',
    marginBottom: 40
  },
  footerText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 2
  }
})

export default InstagramStoryTemplate
