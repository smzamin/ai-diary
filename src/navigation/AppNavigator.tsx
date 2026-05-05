import {createBottomTabNavigator} from '@react-navigation/bottom-tabs'
import {createNativeStackNavigator} from '@react-navigation/native-stack'
import HomeScreen from '../screens/HomeScreen'
import RecordScreen from '../screens/RecordScreen'
import EntryScreen from '../screens/EntryScreen'
import TimelineScreen from '../screens/TimelineScreen'
import SettingsScreen from '../screens/SettingsScreen'
import SignInScreen from '../screens/SignInScreen'
import SignUpScreen from '../screens/SignUpScreen'
import {routes} from '../constants/routes'
import {useTheme} from '../contexts/ThemeContext'
import {Text, View, ActivityIndicator} from 'react-native'
import {useAuth} from '../contexts/AuthContext'
import {HomeIcon, MicIcon, TimelineIcon, SettingsIcon} from '../components/Icons'

export type RootStackParamList = {
  Main: undefined
  [routes.ENTRY]: {entryId?: string; recordingUri?: string}
}

const Tab = createBottomTabNavigator()
const Stack = createNativeStackNavigator<RootStackParamList>()
const AuthStackNav = createNativeStackNavigator()

function AuthStack() {
  return (
    <AuthStackNav.Navigator screenOptions={{headerShown: false}}>
      <AuthStackNav.Screen name={routes.SIGN_IN} component={SignInScreen} />
      <AuthStackNav.Screen name={routes.SIGN_UP} component={SignUpScreen} />
    </AuthStackNav.Navigator>
  )
}

function MainTabs() {
  const {theme} = useTheme()
  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopWidth: 0,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: {width: 0, height: -4},
          shadowOpacity: 0.05,
          shadowRadius: 10,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8
        },
        tabBarIcon: ({focused, color, size}) => {
          const props = {focused, color, size}
          switch (route.name) {
            case routes.HOME:
              return <HomeIcon {...props} />
            case routes.RECORD:
              return <MicIcon {...props} />
            case routes.TIMELINE:
              return <TimelineIcon {...props} />
            case routes.SETTINGS:
              return <SettingsIcon {...props} />
            default:
              return null
          }
        },
        tabBarLabel: ({focused}) => (
          <Text
            style={{
              color: focused ? theme.colors.primary : theme.colors.muted,
              fontSize: 12,
              fontWeight: focused ? '600' : '400',
              marginTop: 4
            }}
          >
            {route.name}
          </Text>
        )
      })}
    >
      <Tab.Screen name={routes.HOME} component={HomeScreen} options={{title: 'Home'}} />
      <Tab.Screen name={routes.RECORD} component={RecordScreen} options={{title: 'Record'}} />
      <Tab.Screen name={routes.TIMELINE} component={TimelineScreen} options={{title: 'Timeline'}} />
      <Tab.Screen name={routes.SETTINGS} component={SettingsScreen} options={{title: 'Settings'}} />
    </Tab.Navigator>
  )
}

export default function AppNavigator() {
  const {user, loading} = useAuth()
  const {theme} = useTheme()

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.colors.background
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    )
  }

  if (!user) {
    return <AuthStack />
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: theme.colors.background},
        headerTintColor: theme.colors.text,
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="Main" component={MainTabs} options={{headerShown: false}} />
      <Stack.Screen
        name={routes.ENTRY}
        component={EntryScreen}
        options={{title: 'Diary Entry', headerBackTitle: 'Back'}}
      />
    </Stack.Navigator>
  )
}
