import React, {useState} from 'react'
import {View, Text, Modal, StyleSheet, TextInput, Pressable, ScrollView, Alert, ActivityIndicator} from 'react-native'
import {useAuth} from '../contexts/AuthContext'
import {useTheme} from '../contexts/ThemeContext'
import {useCategories, useCreateCategory, useDeleteCategory} from '../hooks/useCategories'

interface Props {
  visible: boolean
  onClose: () => void
}

export default function ManageCategoriesModal({visible, onClose}: Props) {
  const {user} = useAuth()
  const {theme} = useTheme()
  const [newCategory, setNewCategory] = useState('')

  const {data: categories = [], isLoading} = useCategories()
  const createCategoryMutation = useCreateCategory()
  const deleteCategoryMutation = useDeleteCategory()

  const styles = createStyles(theme)

  const handleAddCategory = async () => {
    if (!newCategory.trim() || !user?.id) return

    createCategoryMutation.mutate(
      {name: newCategory.trim(), user: user.id as string},
      {
        onSuccess: () => setNewCategory(''),
        onError: (err: any) => Alert.alert('Error', err.message || 'Failed to add category')
      }
    )
  }

  const handleDeleteCategory = (categoryId: string) => {
    Alert.alert('Delete Category', 'Are you sure you want to delete this category? All diary entries in this category will become uncategorized.', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCategoryMutation.mutate(categoryId, {
            onError: (err: any) => Alert.alert('Error', err.message || 'Failed to delete category')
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
            <Text style={styles.modalTitle}>Manage Categories</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Done</Text>
            </Pressable>
          </View>

          <View style={styles.addSection}>
            <TextInput
              style={styles.input}
              placeholder="Add a new category..."
              placeholderTextColor={theme.colors.muted}
              value={newCategory}
              onChangeText={setNewCategory}
            />
            <Pressable
              style={[
                styles.addBtn,
                (!newCategory.trim() || createCategoryMutation.isPending) && styles.addBtnDisabled
              ]}
              onPress={handleAddCategory}
              disabled={!newCategory.trim() || createCategoryMutation.isPending}
            >
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>

          {isLoading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} style={{marginTop: 20}} />
          ) : (
            <ScrollView style={styles.list}>
              {categories.map((category) => {
                const isGlobal = !category.user
                return (
                  <View key={category.id} style={styles.listItem}>
                    <View style={styles.listItemLeft}>
                      <Text style={styles.listText}>{category.name}</Text>
                      {isGlobal && <Text style={styles.defaultBadge}>Default</Text>}
                    </View>
                    {!isGlobal && (
                      <Pressable onPress={() => handleDeleteCategory(category.id)} style={styles.deleteBtn}>
                        <Text style={styles.deleteBtnText}>Delete</Text>
                      </Pressable>
                    )}
                  </View>
                )
              })}
            </ScrollView>
          )}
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
      maxHeight: '85%',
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
    listItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8
    },
    listText: {
      fontSize: 16,
      color: theme.colors.text,
      fontWeight: '500'
    },
    defaultBadge: {
      fontSize: 11,
      color: theme.colors.muted,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      overflow: 'hidden'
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
