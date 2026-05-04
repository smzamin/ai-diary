import { Platform } from 'react-native';

export type DiaryFormatResult = {
  title: string;
  content: string;
  summary: string;
  mood: string;
  mood_score: number;
  sentiment?: string;
};

const defaultAiHost = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://127.0.0.1:3000';
const AI_SERVICE_URL = (globalThis as any)?.process?.env?.AI_SERVICE_URL ?? defaultAiHost;
const AI_SERVICE_KEY = (globalThis as any)?.process?.env?.AI_SERVICE_KEY ?? '';

async function internalAiFetch(path: string, init: RequestInit) {
  if (!AI_SERVICE_URL) {
    throw new Error('AI_SERVICE_URL is not configured');
  }

  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> ?? {}),
  };

  if (AI_SERVICE_KEY) {
    headers.Authorization = `Bearer ${AI_SERVICE_KEY}`;
  }

  const response = await fetch(`${AI_SERVICE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI service error (${response.status}): ${errorText}`);
  }

  return response.json();
}

export const aiService = {
  async transcribeAudio(uri: string): Promise<string> {
    if (!uri) {
      return '';
    }

    if (!AI_SERVICE_URL) {
      return 'Your spoken diary content appears here as transcribed text.';
    }

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: uri.split('/').pop() || 'recording.m4a',
      type: 'audio/m4a',
    } as any);
    formData.append('model', 'Systran/faster-whisper-tiny.en');

    const response = await internalAiFetch('/speech-to-text', {
      method: 'POST',
      body: formData,
    });

    return response.text ?? response.transcription ?? '';
  },

  async formatDiaryEntry(transcript: string): Promise<DiaryFormatResult> {
    if (!transcript) {
      return {
        title: 'Untitled diary entry',
        content: 'Your spoken diary content will appear here.',
        summary: 'AI summary will appear here once your diary is processed.',
        mood: 'neutral',
        mood_score: 5,
        sentiment: 'neutral',
      };
    }

    if (!AI_SERVICE_URL) {
      return {
        title: 'AI Voice Diary entry',
        content: transcript,
        summary: `Summary of: ${transcript.slice(0, 120)}...`,
        mood: 'neutral',
        mood_score: 5,
        sentiment: 'neutral',
      };
    }

    const response = await internalAiFetch('/format-diary', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ transcript }),
    });

    return {
      title: response.title ?? 'AI Voice Diary entry',
      content: response.content ?? transcript,
      summary: response.summary ?? `Summary of: ${transcript.slice(0, 120)}...`,
      mood: response.mood ?? 'neutral',
      mood_score: typeof response.mood_score === 'number' ? response.mood_score : 5,
      sentiment: response.sentiment ?? 'neutral',
    };
  },

  async summarizeText(text: string): Promise<string> {
    if (!text) {
      return 'No text to summarize yet.';
    }

    if (!AI_SERVICE_URL) {
      return `${text.slice(0, 120)}...`;
    }

    const response = await internalAiFetch('/summarize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    return response.summary ?? response.text ?? `${text.slice(0, 120)}...`;
  },
};
