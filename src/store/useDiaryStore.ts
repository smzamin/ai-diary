import {create} from 'zustand'

export type DiaryEntry = {
  id: string
  user: string
  title: string
  content: string
  summary: string
  mood: string
  mood_score: number
  sentiment: string
  personal_notes: string
  created: string
  updated: string
  audio_file?: string
  category?: string
  expand?: {
    category?: {
      id: string
      name: string
    }
  }
}

interface DiaryState {
  entries: DiaryEntry[]
  setEntries: (entries: DiaryEntry[]) => void
  addEntry: (entry: DiaryEntry) => void
  updateEntry: (id: string, updates: Partial<DiaryEntry>) => void
  deleteEntry: (id: string) => void
}

export const useDiaryStore = create<DiaryState>((set) => ({
  entries: [],
  setEntries: (entries) => set({entries}),
  addEntry: (entry) =>
    set((state) => ({
      entries: [entry, ...state.entries],
    })),
  updateEntry: (id, updates) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.id === id ? {...entry, ...updates} : entry
      ),
    })),
  deleteEntry: (id) =>
    set((state) => ({
      entries: state.entries.filter((entry) => entry.id !== id),
    })),
}))
