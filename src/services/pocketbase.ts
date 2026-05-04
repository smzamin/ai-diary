import { Platform } from 'react-native';
import PocketBase from 'pocketbase';

const emulatorHost = Platform.OS === 'android' ? 'http://10.0.2.2:8090' : 'http://127.0.0.1:8090';
const env = (globalThis as any)?.process?.env as Record<string, string> | undefined;
const POCKETBASE_URL = env?.POCKETBASE_URL ?? emulatorHost;

export const pocketbase = new PocketBase(POCKETBASE_URL);

export const authService = {
  async signIn(email: string, password: string) {
    const authData = await pocketbase.collection('users').authWithPassword(email, password);
    pocketbase.authStore.save(authData.token, authData.record);
    return authData;
  },

  async signUp(email: string, password: string, name: string) {
    return pocketbase.collection('users').create({
      email,
      password,
      passwordConfirm: password,
      name,
    });
  },

  logout() {
    pocketbase.authStore.clear();
  },

  isAuthenticated() {
    return pocketbase.authStore.isValid;
  },

  getCurrentUser() {
    return pocketbase.authStore.model;
  },
};

export const diaryService = {
  listEntries(userId?: string) {
    const filter = userId ? `user.id = "${userId}"` : undefined;
    return pocketbase.collection('diary_entries').getFullList({ sort: '-created', filter });
  },

  getEntry(entryId: string) {
    return pocketbase.collection('diary_entries').getOne(entryId);
  },

  createEntry(data: Record<string, unknown>) {
    return pocketbase.collection('diary_entries').create(data);
  },
};

export const audioService = {
  uploadAudio(entryId: string, uri: string) {
    const fileName = uri.split('/').pop() || 'recording.m4a';
    const formData = new FormData();

    formData.append('audio_recording', {
      uri,
      name: fileName,
      type: 'audio/m4a',
    } as any);

    return pocketbase.collection('diary_entries').update(entryId, formData);
  },
};

export function getFileUrl(record: Record<string, unknown>, fieldName: string) {
  return pocketbase.getFileUrl(record, fieldName);
}
