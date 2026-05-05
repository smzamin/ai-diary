import {useState} from 'react'
import {View, Text, TextInput, Pressable, StyleSheet, Alert} from 'react-native'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import {routes} from '../constants/routes'
import {useTheme} from '../contexts/ThemeContext'
import {useAuth} from '../contexts/AuthContext'
import {useMemo} from 'react'
type Props = NativeStackScreenProps<Record<string, object | undefined>, typeof routes.SIGN_UP>

export default function SignUpScreen({navigation}: Props) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const {signUp} = useAuth()
  const {theme} = useTheme()
  const styles = useMemo(() => createStyles(theme), [theme])

  async function handleSignUp() {
    if (!name || !email || !password) {
      Alert.alert('Missing information', 'Please complete all fields to create an account.')
      return
    }

    try {
      setLoading(true)
      await signUp(email, password, name)
    } catch (error) {
      Alert.alert('Sign up failed', 'Please try again with a valid email and password.' + error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create your account</Text>
      <Text style={styles.subtitle}>Sign up to save your diary and get AI-written summaries.</Text>
      <TextInput
        style={styles.input}
        placeholder="Name"
        placeholderTextColor={theme.colors.muted}
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={theme.colors.muted}
        value={email}
        autoCapitalize="none"
        keyboardType="email-address"
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={theme.colors.muted}
        value={password}
        secureTextEntry
        onChangeText={setPassword}
      />
      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleSignUp}
        disabled={loading}
      >
        <Text style={styles.buttonText}>{loading ? 'Creating account…' : 'Sign up'}</Text>
      </Pressable>
      <Pressable style={styles.link} onPress={() => navigation.navigate(routes.SIGN_IN)}>
        <Text style={styles.linkText}>Already have an account? Sign in</Text>
      </Pressable>
    </View>
  )
}

const createStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: theme.colors.background
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 10
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: 16,
    marginBottom: 28,
    lineHeight: 22
  },
  input: {
    height: 52,
    width: '100%',
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: theme.colors.text
  },
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    marginBottom: 16
  },
  buttonDisabled: {
    opacity: 0.7
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700'
  },
  link: {
    alignSelf: 'center'
  },
  linkText: {
    color: theme.colors.primary,
    fontSize: 14
  }
})
