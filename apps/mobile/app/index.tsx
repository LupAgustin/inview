import { useState, useEffect } from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../src/lib/supabase'

interface Property {
  id: string
  name: string
  address: string | null
  status: string
}

export default function HomeScreen() {
  const router = useRouter()
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)

  // ── Auth state ─────────────────────────────────────────────────────────────

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // ── Load properties ────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user) return
    loadProperties()
  }, [user])

  const loadProperties = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('properties')
      .select('id, name, address, status')
      .order('created_at', { ascending: false })

    if (error) {
      Alert.alert('Error', 'Failed to load properties')
    } else {
      setProperties(data ?? [])
    }
    setLoading(false)
  }

  // ── Sign in ────────────────────────────────────────────────────────────────

  const handleSignIn = async () => {
    if (!email.trim() || !password) return
    setAuthLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setAuthLoading(false)
    if (error) Alert.alert('Sign in failed', 'Check your email and password')
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
  }

  // ── Render: Auth screen ────────────────────────────────────────────────────

  if (!user) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar style="dark" />
        <View style={styles.logoRow}>
          <Text style={styles.logoText}>InView</Text>
          <Text style={styles.logoSub}>360° Property Tours</Text>
        </View>
        <View style={styles.authCard}>
          <TextInput
            style={styles.input}
            placeholder="Email address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#9ca3af"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholderTextColor="#9ca3af"
          />
          <TouchableOpacity
            style={[styles.primaryButton, authLoading && styles.buttonDisabled]}
            onPress={handleSignIn}
            disabled={authLoading}
          >
            {authLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Sign in</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  // ── Render: Property list ──────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Properties</Text>
        <TouchableOpacity onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color="#4361ee" size="large" />
      ) : (
        <FlatList
          data={properties}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.propertyCard}
              onPress={() => router.push(`/capture/${item.id}`)}
              activeOpacity={0.7}
            >
              <View style={styles.propertyCardContent}>
                <View style={styles.propertyInfo}>
                  <Text style={styles.propertyName}>{item.name}</Text>
                  {item.address && (
                    <Text style={styles.propertyAddress} numberOfLines={1}>
                      {item.address}
                    </Text>
                  )}
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    item.status === 'published' ? styles.statusPublished : styles.statusDraft,
                  ]}
                >
                  <Text style={styles.statusText}>{item.status}</Text>
                </View>
              </View>
              <Text style={styles.cardAction}>Capture panoramas →</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No properties found</Text>
              <Text style={styles.emptySubtitle}>
                Create a property on the InView web dashboard, then capture panoramas here.
              </Text>
            </View>
          }
          onRefresh={loadProperties}
          refreshing={loading}
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  authContainer: { flex: 1, backgroundColor: '#f9fafb', justifyContent: 'center', padding: 24 },
  logoRow: { alignItems: 'center', marginBottom: 32 },
  logoText: { fontSize: 32, fontWeight: '700', color: '#1a1a4d' },
  logoSub: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  authCard: { gap: 12 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#111827',
  },
  primaryButton: {
    backgroundColor: '#4361ee',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#fff',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  signOutText: { fontSize: 14, color: '#4361ee', fontWeight: '500' },
  loader: { marginTop: 80 },
  list: { padding: 16, gap: 12 },
  propertyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  propertyCardContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  propertyInfo: { flex: 1 },
  propertyName: { fontSize: 16, fontWeight: '600', color: '#111827' },
  propertyAddress: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 },
  statusPublished: { backgroundColor: '#d1fae5' },
  statusDraft: { backgroundColor: '#fef3c7' },
  statusText: { fontSize: 11, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  cardAction: { fontSize: 13, color: '#4361ee', fontWeight: '500' },
  empty: { padding: 32, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#374151' },
  emptySubtitle: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
})
