import {Platform} from 'react-native'

export type DiaryFormatResult = {
  title: string
  content: string
  summary: string
  mood: string
  mood_score: number
  sentiment?: string
}

const defaultAiHost = Platform.OS === 'android' ? 'http://10.0.2.2:8090' : 'http://127.0.0.1:8090'

const AI_SERVICE_URL = (globalThis as any)?.process?.env?.AI_SERVICE_URL ?? defaultAiHost
const AI_SERVICE_KEY = (globalThis as any)?.process?.env?.AI_SERVICE_KEY ?? ''

async function internalAiFetch(path: string, init: RequestInit) {
  if (!AI_SERVICE_URL) {
    throw new Error('AI_SERVICE_URL is not configured')
  }

  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {})
  }

  if (AI_SERVICE_KEY) {
    headers.Authorization = `Bearer ${AI_SERVICE_KEY}`
  }

  const response = await fetch(`${AI_SERVICE_URL}${path}`, {
    ...init,
    headers
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`AI service error (${response.status}): ${errorText}`)
  }

  return response.json()
}

export const aiService = {
  async transcribeAudio(uri: string): Promise<string> {
    let fullText = ''
    await this.transcribeAudioStream(uri, (chunk) => {
      fullText += chunk
    })
    return fullText
  },

  async transcribeAudioStream(uri: string, onChunk: (text: string) => void): Promise<void> {
    if (!uri || !AI_SERVICE_URL) {
      return
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const url = `${AI_SERVICE_URL}/speech-to-text`

      xhr.open('POST', url)

      if (AI_SERVICE_KEY) {
        xhr.setRequestHeader('Authorization', `Bearer ${AI_SERVICE_KEY}`)
      }

      const formData = new FormData()
      formData.append('file', {
        uri,
        name: uri.split('/').pop() || 'recording.m4a',
        type: 'audio/m4a'
      } as any)
      formData.append('model', 'Systran/faster-whisper-tiny.en')

      let lastIndex = 0

      xhr.onprogress = () => {
        const currentText = xhr.responseText
        const newText = currentText.substring(lastIndex)
        const lines = newText.split('\n')

        if (lines.length > 1) {
          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim()
            if (!line) continue
            try {
              const data = JSON.parse(line)
              if (data.text) {
                onChunk(data.text)
              }
            } catch (e) {}
          }
          lastIndex = currentText.lastIndexOf('\n') + 1
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const remainingText = xhr.responseText.substring(lastIndex)
          const lines = remainingText.split('\n')
          for (const line of lines) {
            if (!line.trim()) continue
            try {
              const data = JSON.parse(line)
              if (data.text) {
                onChunk(data.text)
              }
            } catch (e) {}
          }
          resolve()
        } else {
          reject(new Error(`Transcription failed with status ${xhr.status}: ${xhr.statusText}`))
        }
      }

      xhr.onerror = () => {
        reject(new Error('Network error during transcription'))
      }

      xhr.send(formData)
    })
  },

  async formatDiaryEntry(transcript: string): Promise<DiaryFormatResult> {
    if (!transcript) {
      return {
        title: 'Untitled diary entry',
        content: 'Your spoken diary content will appear here.',
        summary: 'AI summary will appear here once your diary is processed.',
        mood: 'neutral',
        mood_score: 5,
        sentiment: 'neutral'
      }
    }

    if (!AI_SERVICE_URL) {
      return {
        title: 'AI Voice Diary entry',
        content: transcript,
        summary: `Summary of: ${transcript.slice(0, 120)}...`,
        mood: 'neutral',
        mood_score: 5,
        sentiment: 'neutral'
      }
    }

    const response = await internalAiFetch('/format-diary', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({transcript})
    })

    return {
      title: response.title ?? 'AI Voice Diary entry',
      content: response.content ?? transcript,
      summary: response.summary ?? `Summary of: ${transcript.slice(0, 120)}...`,
      mood: response.mood ?? 'neutral',
      mood_score: typeof response.mood_score === 'number' ? response.mood_score : 5,
      sentiment: response.sentiment ?? 'neutral'
    }
  },

  async summarizeText(text: string): Promise<string> {
    if (!text) {
      return 'No text to summarize yet.'
    }

    if (!AI_SERVICE_URL) {
      return `${text.slice(0, 120)}...`
    }

    const response = await internalAiFetch('/summarize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({text})
    })

    return response.summary ?? response.text ?? `${text.slice(0, 120)}...`
  },

  async transcribeAudioWS(onChunk: (text: string) => void): Promise<{
    ws: WebSocket
    sendChunk: (data: Blob | ArrayBuffer) => void
    close: () => void
  }> {
    const wsUrl = AI_SERVICE_URL.replace(/^http/, 'ws') + '/ws/transcribe'
    console.log('Connecting to transcription WS:', wsUrl)
    const ws = new WebSocket(wsUrl)

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('WebSocket connection timeout'))
        ws.close()
      }, 10000)

      ws.onopen = () => {
        clearTimeout(timeout)
        console.log('Transcription WS opened')
        resolve({
          ws,
          sendChunk: (data) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(data)
            }
          },
          close: () => ws.close()
        })
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.text) {
            onChunk(data.text)
          } else if (data.status === 'ready') {
            console.log('Transcription backend ready')
          }
        } catch (e) {
          console.error('WS parse error:', e, 'Raw data:', event.data)
        }
      }

      ws.onerror = (e) => {
        console.error('Transcription WS error:', e)
        clearTimeout(timeout)
        reject(new Error('WebSocket connection failed'))
      }

      ws.onclose = (e) => {
        console.log('Transcription WS closed:', e.code, e.reason)
      }
    })
  },

  async sendFileChunk(ws: WebSocket, uri: string): Promise<void> {
    if (ws.readyState !== WebSocket.OPEN) return

    try {
      // The most reliable production way to read a local file as binary in React Native
      // is using XMLHttpRequest. This bypasses fetch polyfill issues and deprecations.
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.onload = () => {
          if (xhr.status === 200 || xhr.status === 0) {
            ws.send(xhr.response) // xhr.response is a Blob because of responseType
            resolve()
          } else {
            reject(new Error(`Failed to read file: ${xhr.status}`))
          }
        }
        xhr.onerror = () => reject(new Error('XHR failed'))
        xhr.responseType = 'blob'
        xhr.open('GET', uri, true)
        xhr.send()
      })
    } catch (error) {
      console.error('Error sending file chunk:', error)
    }
  }
}
