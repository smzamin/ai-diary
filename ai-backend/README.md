# AI Diary Backend

This backend provides local AI endpoints for the Expo app. It runs speech transcription with a locally downloaded HuggingFace model and text formatting/summarization with OpenRouter.

## Setup

1. Install Node dependencies:
   ```bash
   cd ai-backend
   npm install
   ```

2. Install Python dependencies:
   ```bash
   cd ai-backend
   python3 -m pip install -r requirements.txt
   ```

3. Copy `.env.example` to `.env` and configure environment variables:
   - `OPENROUTER_API_KEY`
   - `OPENROUTER_MODEL` (optional, defaults to `google/gemini-pro`)
   - `LOCAL_MODEL` (optional, defaults to `Systran/faster-whisper-tiny.en`)
   - `PORT` (optional, defaults to `3000`)
   - `PYTHON_PATH` (optional, defaults to `python3`)

4. Start the backend:
   ```bash
   npm start
   ```

## Notes

- The `/speech-to-text` endpoint now runs transcription locally using the specified model and does not require a HuggingFace API key.
- The local model will be downloaded automatically by `faster-whisper`.
- You still need `OPENROUTER_API_KEY` for text formatting and summarization if you want real AI output there.

## Endpoints

- `POST /speech-to-text` — multipart form upload with `file` and optional `model`
- `POST /format-diary` — JSON body with `transcript`
- `POST /summarize` — JSON body with `text`
- `GET /health` — health check
