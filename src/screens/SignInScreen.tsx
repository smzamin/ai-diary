import {useState} from 'react'
import {View, Text, TextInput, Pressable, StyleSheet, Alert} from 'react-native'
import {NativeStackScreenProps} from '@react-navigation/native-stack'
import {routes} from '../constants/routes'
import {useTheme} from '../contexts/ThemeContext'
import {useAuth} from '../contexts/AuthContext'
import {useMemo} from 'react'
type Props = NativeStackScreenProps<Record<string, object | undefined>, typeof routes.SIGN_IN>

export default function SignInScreen({navigation}: Props) {
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpId, setOtpId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const {requestOTP, signInWithOTP} = useAuth()
  const {theme} = useTheme()
  const styles = useMemo(() => createStyles(theme), [theme])

  async function handleRequestOTP() {
    if (!email) {
      Alert.alert('Missing email', 'Please provide your email address.')
      return
    }

    try {
      setLoading(true)
      const response = await requestOTP(email)
      setOtpId(response.otpId)
      Alert.alert('Code sent', 'Please check your email for the verification code.')
    } catch (error) {
      Alert.alert('Request failed', 'Unable to send code. Please check your email and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOTP() {
    if (!otpCode || !otpId) {
      Alert.alert('Missing code', 'Please enter the 6-digit code sent to your email.')
      return
    }

    try {
      setLoading(true)
      await signInWithOTP(otpId, otpCode)
    } catch (error) {
      Alert.alert('Sign in failed', 'Invalid code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome</Text>
      <Text style={styles.subtitle}>
        {otpId
          ? 'Enter the 6-digit code sent to your email to continue.'
          : 'Enter your email to receive a magic link for a passwordless sign in.'}
      </Text>

      {!otpId ? (
        <>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={theme.colors.muted}
            value={email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
          />
          <Pressable
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleRequestOTP}
            disabled={loading}
          >
            <Text style={styles.buttonText}>{loading ? 'Sending…' : 'Send Magic Link'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <TextInput
            style={styles.input}
            placeholder="6-digit code"
            placeholderTextColor={theme.colors.muted}
            value={otpCode}
            keyboardType="number-pad"
            maxLength={6}
            onChangeText={setOtpCode}
          />
          <Pressable
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleVerifyOTP}
            disabled={loading}
          >
            <Text style={styles.buttonText}>{loading ? 'Verifying…' : 'Verify & Sign In'}</Text>
          </Pressable>
          <Pressable style={styles.link} onPress={() => setOtpId(null)}>
            <Text style={styles.linkText}>Use a different email</Text>
          </Pressable>
        </>
      )}

      <Pressable style={styles.link} onPress={() => navigation.navigate(routes.SIGN_UP)}>
        <Text style={styles.linkText}>Create an account</Text>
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
