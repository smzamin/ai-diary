import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'

export interface QueuedRecording {
  id: string
  uri: string
  timestamp: string
}

const QUEUE_KEY = '@offline_recording_queue'

class SyncService {
  private isProcessing = false

  async addToQueue(uri: string): Promise<void> {
    try {
      const currentQueue = await this.getQueue()
      const newEntry: QueuedRecording = {
        id: Date.now().toString(),
        uri,
        timestamp: new Date().toISOString()
      }
      currentQueue.push(newEntry)
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(currentQueue))
      console.log('Recording added to offline queue:', newEntry.id)
    } catch (error) {
      console.error('Failed to add recording to queue', error)
    }
  }

  async getQueue(): Promise<QueuedRecording[]> {
    try {
      const data = await AsyncStorage.getItem(QUEUE_KEY)
      return data ? JSON.parse(data) : []
    } catch {
      return []
    }
  }

  async removeFromQueue(id: string): Promise<void> {
    try {
      const currentQueue = await this.getQueue()
      const newQueue = currentQueue.filter((item) => item.id !== id)
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(newQueue))
    } catch (error) {
      console.error('Failed to remove recording from queue', error)
    }
  }

  async isOnline(): Promise<any> {
    const state = await NetInfo.fetch()
    return state.isConnected && state.isInternetReachable !== false
  }

  async processQueue(
    processCallback: (recording: QueuedRecording) => Promise<boolean>
  ): Promise<void> {
    if (this.isProcessing) return

    const online = await this.isOnline()
    if (!online) return

    const queue = await this.getQueue()
    if (queue.length === 0) return

    this.isProcessing = true
    try {
      console.log(`Processing offline queue: ${queue.length} items`)
      for (const item of queue) {
        // Double check connection before processing each
        const stillOnline = await this.isOnline()
        if (!stillOnline) break

        try {
          const success = await processCallback(item)
          if (success) {
            await this.removeFromQueue(item.id)
          }
        } catch (err) {
          console.error(`Failed to process queued item ${item.id}:`, err)
        }
      }
    } finally {
      this.isProcessing = false
    }
  }

  // Subscribe to network changes to automatically trigger sync
  initAutoSync(processCallback: (recording: QueuedRecording) => Promise<boolean>) {
    return NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        this.processQueue(processCallback)
      }
    })
  }
}

export const syncService = new SyncService()
