require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const upload = multer({ storage: multer.memoryStorage() });
const app = express();

const LOCAL_MODEL = process.env.LOCAL_MODEL || 'Systran/faster-whisper-tiny.en';
const PYTHON_EXECUTABLE = process.env.PYTHON_PATH || 'python3';
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'google/gemini-pro';
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

function getFileExtension(mimetype) {
  if (!mimetype) return 'm4a';
  if (mimetype.includes('mpeg')) return 'mp3';
  if (mimetype.includes('wav')) return 'wav';
  if (mimetype.includes('ogg')) return 'ogg';
  if (mimetype.includes('x-m4a') || mimetype.includes('mp4') || mimetype.includes('m4a')) return 'm4a';
  return 'm4a';
}

function transcribeWithLocalModel(audioPath, model) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, 'transcribe.py');
    const child = spawn(PYTHON_EXECUTABLE, [scriptPath, '--audio', audioPath, '--model', model], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Local transcription failed (${code}): ${stderr}`));
      }

      try {
        const result = JSON.parse(stdout);
        resolve(result);
      } catch (parseError) {
        reject(new Error(`Unable to parse transcription output: ${parseError.message}\n${stdout}`));
      }
    });
  });
}

app.post('/speech-to-text', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Audio file is required.' });
  }

  const model = req.body.model || LOCAL_MODEL;
  const extension = getFileExtension(req.file.mimetype);
  const tempFilePath = path.join(os.tmpdir(), `ai-diary-${crypto.randomUUID()}.${extension}`);

  try {
    fs.writeFileSync(tempFilePath, req.file.buffer);
    const transcriptionResult = await transcribeWithLocalModel(tempFilePath, model);
    const text = transcriptionResult.text || transcriptionResult.transcription || '';
    return res.json({ transcription: text, text });
  } catch (error) {
    return res.status(500).json({ error: error?.message ?? 'Speech recognition failed.' });
  } finally {
    try {
      fs.unlinkSync(tempFilePath);
    } catch {
      // ignore cleanup errors
    }
  }
});

async function createOpenRouterCompletion(prompt) {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not configured.');
  }

  const response = await fetch('https://openrouter.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'OpenRouter completion failed.');
  }

  return data?.choices?.[0]?.message?.content ?? '';
}

app.post('/format-diary', async (req, res) => {
  try {
    const transcript = req.body.transcript;
    if (!transcript) {
      return res.status(400).json({ error: 'Transcript text is required.' });
    }

    if (!OPENROUTER_API_KEY) {
      return res.json({
        title: 'AI Voice Diary entry',
        content: transcript,
        summary: `${transcript.slice(0, 120)}...`,
        mood: 'neutral',
        mood_score: 5,
        sentiment: 'neutral',
      });
    }

    const prompt = `You are an empathic diary assistant. Create a polished diary entry from the transcript below. Then provide a short mood label and mood score from 1 to 10. Return only valid JSON with keys title, content, summary, mood, and mood_score.\n\nTranscript:\n${transcript}`;
    const completion = await createOpenRouterCompletion(prompt);

    try {
      const parsed = JSON.parse(completion);
      return res.json(parsed);
    } catch (error) {
      return res.json({
        title: 'AI Voice Diary entry',
        content: transcript,
        summary: `${transcript.slice(0, 120)}...`,
        mood: 'neutral',
        mood_score: 5,
      });
    }
  } catch (error) {
    return res.status(500).json({ error: error?.message ?? 'Diary formatting failed.' });
  }
});

app.post('/summarize', async (req, res) => {
  try {
    const text = req.body.text;
    if (!text) {
      return res.status(400).json({ error: 'Text is required to summarize.' });
    }

    if (!OPENROUTER_API_KEY) {
      return res.json({ summary: `${text.slice(0, 120)}...`, text });
    }

    const prompt = `Summarize the following diary content in one or two concise sentences:\n\n${text}`;
    const completion = await createOpenRouterCompletion(prompt);
    return res.json({ summary: completion, text });
  } catch (error) {
    return res.status(500).json({ error: error?.message ?? 'Summarization failed.' });
  }
});

app.listen(PORT, () => {
  console.log(`AI backend listening on http://localhost:${PORT}`);
});
