import React, {useState} from 'react'
import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  Alert,
  StyleProp,
  ViewStyle,
  TextStyle
} from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'

export interface ShareStoryButtonProps {
  entry: {
    title?: string
    summary?: string
    mood?: string
    mood_score?: number
    created: string
  } | null
  theme: any
  buttonStyle?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

/**
 * Robust HTML escaping helper to prevent XSS and rendering glitches
 * when inserting dynamic user input into the HTML template.
 */
const escapeHtml = (text?: string): string => {
  if (!text) return ''
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/`/g, '&#96;')
}

/**
 * Generates custom gradient colors based on the entry's mood score
 * for a premium, context-aware shared story.
 */
const getGradientColors = (moodScore?: number, theme?: any) => {
  const fallbackPrimary = theme?.colors?.primary || '#0e53e9'
  const fallbackAccent = theme?.colors?.accent || '#10B981'

  if (moodScore === undefined) {
    return {primary: fallbackPrimary, accent: fallbackAccent}
  }

  if (moodScore >= 7) {
    // Uplifting, vibrant: Emerald Green to Bright Cyan/Blue
    return {
      primary: theme?.colors?.moodGood || '#10B981',
      accent: '#06B6D4'
    }
  } else if (moodScore >= 4) {
    // Steady, warm: Amber Orange to Coral/Rose
    return {
      primary: theme?.colors?.moodNeutral || '#F59E0B',
      accent: '#F43F5E'
    }
  } else {
    // Deeply reflective: Royal Indigo to Dark Crimson/Red
    return {
      primary: '#6366F1',
      accent: theme?.colors?.moodLow || '#EF4444'
    }
  }
}

export default function ShareStoryButton({
  entry,
  theme,
  buttonStyle,
  textStyle
}: ShareStoryButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const handleShareStory = async () => {
    if (!entry) {
      Alert.alert('No Entry', 'There is no entry content available to share.')
      return
    }

    setIsGenerating(true)
    try {
      const gradient = getGradientColors(entry.mood_score, theme)
      const safeMood = escapeHtml(entry.mood || 'Neutral')
      const safeTitle = escapeHtml(entry.title || 'Daily Reflection')
      const safeSummary = escapeHtml(entry.summary || 'No summary available.')
      const formattedDate = new Date(entry.created).toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap');
              
              * {
                box-sizing: border-box;
              }
              
              body {
                margin: 0;
                padding: 0;
                font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                background: linear-gradient(135deg, ${gradient.primary} 0%, ${gradient.accent} 100%);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                width: 1080px;
                height: 1920px;
                color: white;
                position: relative;
                overflow: hidden;
              }

              /* Soft decorative background glow blobs for a rich, modern look */
              .blob {
                position: absolute;
                border-radius: 50%;
                filter: blur(120px);
                opacity: 0.25;
                z-index: 1;
              }
              .blob-1 {
                top: 15%;
                left: 10%;
                width: 600px;
                height: 600px;
                background: white;
              }
              .blob-2 {
                bottom: 15%;
                right: 10%;
                width: 700px;
                height: 700px;
                background: rgba(255, 255, 255, 0.4);
              }

              .container {
                position: relative;
                z-index: 2;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                height: 100%;
                padding: 120px 80px;
              }

              .card {
                background: rgba(255, 255, 255, 0.12);
                backdrop-filter: blur(35px);
                -webkit-backdrop-filter: blur(35px);
                width: 100%;
                border-radius: 48px;
                padding: 80px 70px;
                box-shadow: 0 40px 100px rgba(0, 0, 0, 0.25);
                border: 1px solid rgba(255, 255, 255, 0.25);
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                flex-grow: 0;
                margin-top: auto;
                margin-bottom: auto;
              }

              .mood-badge {
                align-self: flex-start;
                background: rgba(255, 255, 255, 0.2);
                border: 1px solid rgba(255, 255, 255, 0.3);
                padding: 12px 28px;
                border-radius: 50px;
                font-size: 20px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 2.5px;
                margin-bottom: 48px;
                color: #FFFFFF;
                display: flex;
                align-items: center;
                gap: 8px;
              }

              .title {
                font-size: 54px;
                font-weight: 800;
                margin-bottom: 36px;
                line-height: 1.25;
                letter-spacing: -1px;
                color: #FFFFFF;
                text-shadow: 0 2px 10px rgba(0,0,0,0.1);
              }

              .summary {
                font-size: 32px;
                line-height: 1.6;
                font-weight: 400;
                opacity: 0.95;
                color: rgba(255, 255, 255, 0.95);
                margin-bottom: 64px;
                word-wrap: break-word;
              }

              .divider {
                height: 1px;
                background: rgba(255, 255, 255, 0.15);
                width: 100%;
                margin-bottom: 40px;
              }

              .footer {
                display: flex;
                justify-content: space-between;
                align-items: center;
                width: 100%;
              }

              .date {
                font-size: 22px;
                font-weight: 600;
                opacity: 0.8;
                color: rgba(255, 255, 255, 0.8);
              }

              .app-branding {
                font-size: 28px;
                font-weight: 800;
                letter-spacing: 3px;
                text-transform: uppercase;
                opacity: 0.9;
                color: #FFFFFF;
                margin-top: 40px;
              }
            </style>
          </head>
          <body>
            <!-- Dynamic blur blobs for stunning depth -->
            <div class="blob blob-1"></div>
            <div class="blob blob-2"></div>

            <div class="container">
              <div class="card">
                <div>
                  <div class="mood-badge">
                    <span>✨</span> ${safeMood} vibe
                  </div>
                  <div class="title">${safeTitle}</div>
                  <div class="summary">${safeSummary}</div>
                </div>
                <div>
                  <div class="divider"></div>
                  <div class="footer">
                    <span class="date">${formattedDate}</span>
                  </div>
                </div>
              </div>
              <div class="app-branding">AI Voice Diary</div>
            </div>
          </body>
        </html>
      `

      const {uri} = await Print.printToFileAsync({
        html: htmlContent,
        width: 1080,
        height: 1920 // 9:16 aspect ratio (standard Instagram/TikTok story)
      })

      await Sharing.shareAsync(uri)
    } catch (error) {
      console.error('[ShareStoryButton] Generation Error:', error)
      Alert.alert('Share Failed', 'Could not generate shareable story card.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <Pressable
      onPress={handleShareStory}
      disabled={isGenerating}
      style={({pressed}) => [
        styles.storyButton,
        {backgroundColor: theme.colors.accent},
        pressed && styles.pressed,
        buttonStyle
      ]}
    >
      {isGenerating ? (
        <ActivityIndicator size="small" color="#FFF" />
      ) : (
        <Text style={[styles.storyButtonText, textStyle]}>Story</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  storyButton: {
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  storyButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700'
  },
  pressed: {
    opacity: 0.85
  }
})
