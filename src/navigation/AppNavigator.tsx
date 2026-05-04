import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import RecordScreen from '../screens/RecordScreen';
import EntryScreen from '../screens/EntryScreen';
import TimelineScreen from '../screens/TimelineScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SignInScreen from '../screens/SignInScreen';
import SignUpScreen from '../screens/SignUpScreen';
import { routes } from '../constants/routes';
import { theme } from '../styles/theme';
import { Text } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={routes.SIGN_IN} component={SignInScreen} />
      <Stack.Screen name={routes.SIGN_UP} component={SignUpScreen} />
    </Stack.Navigator>
  );
}

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.text }}>
      <Stack.Screen name={routes.HOME} component={HomeScreen} options={{ title: 'AI Voice Diary' }} />
      <Stack.Screen name={routes.ENTRY} component={EntryScreen} options={{ title: 'Diary Entry' }} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { user } = useAuth();

  if (!user) {
    return <AuthStack />;
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { backgroundColor: theme.colors.surface },
        tabBarLabel: ({ focused }) => <Text style={{ color: focused ? theme.colors.primary : theme.colors.muted }}>{route.name}</Text>,
      })}
    >
      <Tab.Screen name={routes.HOME} component={HomeStack} />
      <Tab.Screen name={routes.RECORD} component={RecordScreen} />
      <Tab.Screen name={routes.TIMELINE} component={TimelineScreen} />
      <Tab.Screen name={routes.SETTINGS} component={SettingsScreen} />
    </Tab.Navigator>
  );
}
