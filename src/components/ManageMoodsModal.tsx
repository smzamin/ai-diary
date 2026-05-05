import React, {useState} from 'react'
import {View, Text, Modal, StyleSheet, TextInput, Pressable, ScrollView, Alert} from 'react-native'
import {useAuth} from '../contexts/AuthContext'
import {useTheme} from '../contexts/ThemeContext'
import {useCreateMood, useDeleteMood} from '../hooks/useMoods'

export interface Mood {
  id: string
  name: string
  user: string
}

interface Props {
  visible: boolean
  onClose: () => void
  moods: Mood[]
}

export default function ManageMoodsModal({visible, onClose, moods}: Props) {
  const {user} = useAuth()
  const {theme} = useTheme()
  const [newMood, setNewMood] = useState('')

  const createMoodMutation = useCreateMood()
  const deleteMoodMutation = useDeleteMood()

  const styles = createStyles(theme)

  const handleAddMood = async () => {
    if (!newMood.trim() || !user?.id) return

    createMoodMutation.mutate(
      {name: newMood.trim(), user: user.id as string},
      {
        onSuccess: () => setNewMood(''),
        onError: (err: any) => Alert.alert('Error', err.message || 'Failed to add mood')
      }
    )
  }

  const handleDeleteMood = (moodId: string) => {
    Alert.alert('Delete Mood', 'Are you sure you want to delete this mood?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteMoodMutation.mutate(moodId, {
            onError: (err: any) => Alert.alert('Error', err.message || 'Failed to delete mood')
          })
        }
      }
    ])
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Manage Moods</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Done</Text>
            </Pressable>
          </View>

          <View style={styles.addSection}>
            <TextInput
              style={styles.input}
              placeholder="Add a new mood..."
              placeholderTextColor={theme.colors.muted}
              value={newMood}
              onChangeText={setNewMood}
            />
            <Pressable
              style={[
                styles.addBtn,
                (!newMood.trim() || createMoodMutation.isPending) && styles.addBtnDisabled
              ]}
              onPress={handleAddMood}
              disabled={!newMood.trim() || createMoodMutation.isPending}
            >
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.list}>
            {moods.map((mood) => {
              const isGlobal = !mood.user
              return (
                <View key={mood.id} style={styles.listItem}>
                  <Text style={styles.listText}>{mood.name}</Text>
                  {!isGlobal && (
                    <Pressable onPress={() => handleDeleteMood(mood.id)} style={styles.deleteBtn}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </Pressable>
                  )}
                </View>
              )
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const createStyles = (theme: any) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end'
    },
    modalContent: {
      backgroundColor: theme.colors.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      minHeight: '60%',
      padding: 24
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 24
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: theme.colors.text
    },
    closeBtn: {
      padding: 8
    },
    closeBtnText: {
      color: theme.colors.primary,
      fontSize: 16,
      fontWeight: '600'
    },
    addSection: {
      flexDirection: 'row',
      marginBottom: 24,
      gap: 12
    },
    input: {
      flex: 1,
      height: 48,
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      paddingHorizontal: 16,
      color: theme.colors.text,
      borderWidth: 1,
      borderColor: theme.colors.border
    },
    addBtn: {
      height: 48,
      paddingHorizontal: 20,
      backgroundColor: theme.colors.primary,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center'
    },
    addBtnDisabled: {
      opacity: 0.5
    },
    addBtnText: {
      color: '#FFFFFF',
      fontWeight: '600',
      fontSize: 16
    },
    list: {
      flex: 1
    },
    listItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border
    },
    listText: {
      fontSize: 16,
      color: theme.colors.text
    },
    deleteBtn: {
      padding: 8
    },
    deleteBtnText: {
      color: theme.colors.danger || '#ef4444',
      fontSize: 14,
      fontWeight: '600'
    }
  })
