import { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native'
import { useLocalSearchParams, useNavigation } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import * as FileSystem from 'expo-file-system'
import { supabase } from '../../src/lib/supabase'

interface Room {
  id: string
  name: string
  order_index: number
  panorama_url: string | null
}

type UploadStatus = 'idle' | 'picking' | 'processing' | 'uploading' | 'done' | 'error'

interface RoomUploadState {
  status: UploadStatus
  progress: number
  error?: string
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

async function blobToBase64(uri: string): Promise<string> {
  return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })
}

// ─── CaptureScreen ──────────────────────────────────────────────────────────────

export default function CaptureScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>()
  const navigation = useNavigation()
  const [rooms, setRooms] = useState<Room[]>([])
  const [loadingRooms, setLoadingRooms] = useState(true)
  const [uploadStates, setUploadStates] = useState<Record<string, RoomUploadState>>({})

  // ── Load rooms ──────────────────────────────────────────────────────────────

  useEffect(() => {
    loadRooms()
  }, [propertyId])

  const loadRooms = useCallback(async () => {
    setLoadingRooms(true)
    const { data, error } = await supabase
      .from('rooms')
      .select('id, name, order_index, panorama_url')
      .eq('property_id', propertyId)
      .order('order_index', { ascending: true })

    if (error) {
      Alert.alert('Error', 'Failed to load rooms')
    } else {
      setRooms(data ?? [])
      navigation.setOptions({
        title: `Capture — ${data?.length ?? 0} rooms`,
      })
    }
    setLoadingRooms(false)
  }, [propertyId])

  // ── Upload panorama ─────────────────────────────────────────────────────────

  const setRoomStatus = useCallback(
    (roomId: string, patch: Partial<RoomUploadState>) => {
      setUploadStates((prev) => ({
        ...prev,
        [roomId]: { ...{ status: 'idle', progress: 0 }, ...prev[roomId], ...patch },
      }))
    },
    [],
  )

  const handleCapture = useCallback(
    async (room: Room) => {
      setRoomStatus(room.id, { status: 'picking', progress: 0, error: undefined })

      // Choose source: camera or library
      Alert.alert(
        'Add panorama',
        'How would you like to add the panorama for ' + room.name + '?',
        [
          {
            text: 'Take photo',
            onPress: () => captureFromCamera(room),
          },
          {
            text: 'Choose from library',
            onPress: () => pickFromLibrary(room),
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setRoomStatus(room.id, { status: 'idle' }),
          },
        ],
      )
    },
    [setRoomStatus],
  )

  const captureFromCamera = async (room: Room) => {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) {
      Alert.alert('Permission required', 'Camera permission is needed to capture panoramas.')
      setRoomStatus(room.id, { status: 'idle' })
      return
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      exif: false,
    })

    if (!result.canceled && result.assets[0]) {
      await processAndUpload(room, result.assets[0].uri)
    } else {
      setRoomStatus(room.id, { status: 'idle' })
    }
  }

  const pickFromLibrary = async (room: Room) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      Alert.alert('Permission required', 'Photo library access is needed to upload panoramas.')
      setRoomStatus(room.id, { status: 'idle' })
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      exif: false,
    })

    if (!result.canceled && result.assets[0]) {
      await processAndUpload(room, result.assets[0].uri)
    } else {
      setRoomStatus(room.id, { status: 'idle' })
    }
  }

  const processAndUpload = async (room: Room, uri: string) => {
    try {
      // Step 1: Compress for upload (max 6144px wide, WebP preferred)
      setRoomStatus(room.id, { status: 'processing', progress: 10 })
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 4096 } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG },
      )

      // Step 2: Upload to Supabase Storage
      setRoomStatus(room.id, { status: 'uploading', progress: 40 })
      const path = `panoramas/${room.id}.jpg`
      const base64 = await blobToBase64(manipulated.uri)

      const { error: uploadError } = await supabase.storage
        .from('panoramas')
        .upload(path, decode(base64), {
          contentType: 'image/jpeg',
          upsert: true,
        })

      if (uploadError) throw uploadError

      setRoomStatus(room.id, { status: 'uploading', progress: 80 })

      // Step 3: Get public URL and update room record
      const {
        data: { publicUrl },
      } = supabase.storage.from('panoramas').getPublicUrl(path)

      const { error: updateError } = await supabase
        .from('rooms')
        .update({ panorama_url: publicUrl })
        .eq('id', room.id)

      if (updateError) throw updateError

      setRoomStatus(room.id, { status: 'done', progress: 100 })

      // Refresh room list to show new thumbnail
      await loadRooms()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      setRoomStatus(room.id, { status: 'error', progress: 0, error: message })
      Alert.alert('Upload failed', message)
    }
  }

  const doneCount = rooms.filter((r) => r.panorama_url).length

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loadingRooms) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#4361ee" />
      </SafeAreaView>
    )
  }

  if (rooms.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.emptyTitle}>No rooms configured</Text>
        <Text style={styles.emptySubtitle}>
          Add rooms to this property from the InView web dashboard.
        </Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Progress header */}
      <View style={styles.progressHeader}>
        <Text style={styles.progressText}>
          {doneCount}/{rooms.length} panoramas captured
        </Text>
        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${(doneCount / rooms.length) * 100}%` as `${number}%` },
            ]}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {rooms.map((room, index) => {
          const state = uploadStates[room.id] ?? { status: 'idle', progress: 0 }
          const hasPanorama = Boolean(room.panorama_url)
          const isActive = state.status !== 'idle' && state.status !== 'done' && state.status !== 'error'

          return (
            <View key={room.id} style={styles.roomCard}>
              {/* Room header */}
              <View style={styles.roomHeader}>
                <View style={styles.roomBadge}>
                  <Text style={styles.roomBadgeText}>{index + 1}</Text>
                </View>
                <Text style={styles.roomName}>{room.name}</Text>
                {hasPanorama && (
                  <View style={styles.checkBadge}>
                    <Text style={styles.checkText}>✓</Text>
                  </View>
                )}
              </View>

              {/* Panorama thumbnail */}
              {room.panorama_url ? (
                <Image
                  source={{ uri: room.panorama_url }}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.thumbnailPlaceholder}>
                  <Text style={styles.thumbnailPlaceholderText}>No panorama yet</Text>
                </View>
              )}

              {/* Upload progress */}
              {isActive && (
                <View style={styles.uploadProgress}>
                  <Text style={styles.uploadProgressLabel}>
                    {state.status === 'processing' ? 'Processing…' : 'Uploading…'}{' '}
                    {state.progress}%
                  </Text>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${state.progress}%` as `${number}%` },
                      ]}
                    />
                  </View>
                </View>
              )}

              {/* Error */}
              {state.status === 'error' && (
                <Text style={styles.errorText}>{state.error ?? 'Upload failed'}</Text>
              )}

              {/* Action button */}
              <TouchableOpacity
                style={[
                  styles.captureButton,
                  hasPanorama && styles.recaptureButton,
                  isActive && styles.buttonDisabled,
                ]}
                onPress={() => handleCapture(room)}
                disabled={isActive}
                activeOpacity={0.7}
              >
                {isActive ? (
                  <ActivityIndicator color="#4361ee" size="small" />
                ) : (
                  <Text
                    style={[
                      styles.captureButtonText,
                      hasPanorama && styles.recaptureButtonText,
                    ]}
                  >
                    {hasPanorama ? 'Replace panorama' : 'Capture panorama'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

// ─── Base64 decode helper for Supabase upload ──────────────────────────────────

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }
  return bytes
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#374151', textAlign: 'center' },
  emptySubtitle: { fontSize: 14, color: '#9ca3af', textAlign: 'center', marginTop: 8 },
  progressHeader: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    gap: 8,
  },
  progressText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  progressBarTrack: {
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#4361ee',
    borderRadius: 4,
  },
  list: { padding: 16, gap: 16 },
  roomCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
    gap: 0,
  },
  roomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  roomBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomBadgeText: { fontSize: 12, fontWeight: '700', color: '#4361ee' },
  roomName: { flex: 1, fontSize: 15, fontWeight: '600', color: '#111827' },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { fontSize: 13, color: '#065f46' },
  thumbnail: { width: '100%', height: 140 },
  thumbnailPlaceholder: {
    width: '100%',
    height: 100,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailPlaceholderText: { fontSize: 13, color: '#9ca3af' },
  uploadProgress: { padding: 14, gap: 6 },
  uploadProgressLabel: { fontSize: 13, color: '#6b7280' },
  errorText: { fontSize: 13, color: '#ef4444', paddingHorizontal: 14, paddingVertical: 6 },
  captureButton: {
    margin: 14,
    backgroundColor: '#4361ee',
    borderRadius: 12,
    padding: 13,
    alignItems: 'center',
  },
  recaptureButton: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#4361ee',
  },
  buttonDisabled: { opacity: 0.6 },
  captureButtonText: { fontSize: 14, fontWeight: '600', color: '#fff' },
  recaptureButtonText: { color: '#4361ee' },
})
