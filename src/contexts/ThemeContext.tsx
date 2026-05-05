import React, {createContext, useContext, useState, useEffect} from 'react'
import {useColorScheme} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {lightTheme, darkTheme} from '../styles/theme'

type ThemeType = typeof lightTheme

interface ThemeContextType {
  theme: ThemeType
  isDarkMode: boolean
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const deviceColorScheme = useColorScheme()
  const [isDarkMode, setIsDarkMode] = useState(deviceColorScheme === 'dark')

  useEffect(() => {
    // Load saved theme preference
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('theme_preference')
        if (savedTheme !== null) {
          setIsDarkMode(savedTheme === 'dark')
        }
      } catch (e) {
        console.error('Failed to load theme preference', e)
      }
    }
    loadTheme()
  }, [])

  const toggleTheme = async () => {
    const newMode = !isDarkMode
    setIsDarkMode(newMode)
    try {
      await AsyncStorage.setItem('theme_preference', newMode ? 'dark' : 'light')
    } catch (e) {
      console.error('Failed to save theme preference', e)
    }
  }

  const theme = isDarkMode ? darkTheme : lightTheme

  return (
    <ThemeContext.Provider value={{theme, isDarkMode, toggleTheme}}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
