# AI Voice Diary

This repository contains the starter implementation for the AI Voice Diary app, built with React Native and Expo.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the app:
   ```bash
   npm start
   ```

3. Open on your target platform:
   - Android: `npm run android`
   - iOS: `npm run ios`
   - Web: `npm run web`

## Project Structure

- `App.tsx` – app entry point and navigation container
- `src/navigation/` – navigation stack and tabs
- `src/screens/` – screen components for Home, Record, Entry, Timeline, Settings
- `src/services/` – PocketBase integration
- `src/styles/` – shared theming and styling
- `src/constants/` – app route constants
- `pocketbase/` – local PocketBase deployment and collection model

## Running the Backend locally

The backend is a unified Go application using PocketBase. It handles data storage and AI processing (Whisper transcription and LLM formatting).

1. Go to the `pb_app/` directory.
2. Ensure you have Go 1.21+ installed.
3. If you haven't yet, set up the Python environment for transcription:
   ```bash
   cd pb_app
   # The .venv was migrated from the old backend, but if it's missing:
   python3 -m venv .venv
   source .venv/bin/activate
   pip install faster-whisper
   ```
4. Run the backend:
   ```bash
   yarn pocketbase:start
   ```

Then open the admin console at:
- http://localhost:8090/_/#/collections

### AI Configuration

The backend handles speech transcription locally (via Whisper) and text formatting / summarization via OpenRouter.

Environment variables for the `pb_app`:
- Create a `.env` file in `pb_app/` with:
  - `OPENROUTER_API_KEY` – your OpenRouter API key.
  - `OPENROUTER_MODEL` – (optional) defaults to `google/gemini-pro`.
  - `LOCAL_MODEL` – (optional) defaults to `Systran/faster-whisper-tiny.en`.

### Next Step

The migration to a unified Go-based backend is complete. The app now uses a single service for data and AI processing. Next we can add actual voice recording, transcription, and backend authentication flows.

