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

## Running PocketBase locally

PocketBase is configured to run in Docker for local backend testing.

From the repository root:

```bash
npm run pocketbase:start
```

Then open the admin console at:

- http://localhost:8090/_/#/collections

> For Android emulators, the app connects to PocketBase using `http://10.0.2.2:8090`.
> For iOS simulators and web, it uses `http://127.0.0.1:8090`.

To stop the PocketBase backend:

```bash
npm run pocketbase:stop
```

## Testing on iOS / Android emulators

Once dependencies are installed, use Expo scripts to launch the app:

- Android emulator: `npm run android`
- iOS simulator: `npm run ios`
- Web browser: `npm run web`

If you use VS Code, the following tasks are available:

- `Start Expo`
- `Run Android emulator`
- `Run iOS simulator`
- `Start PocketBase`

## AI Configuration

The app uses a local AI backend instead of OpenAI. The backend proxies speech transcription to HuggingFace and text formatting / summarization to OpenRouter or Google Gemini.

Environment variables for the app:

- `AI_SERVICE_URL` – base URL of your local AI backend (`http://127.0.0.1:3000` for desktop/web, `http://10.0.2.2:3000` for Android emulator)
- `AI_SERVICE_KEY` – optional bearer token for the local AI endpoint

### Local AI backend

A local backend is included in `ai-backend/`.

1. Install dependencies:
   ```bash
   npm run ai-backend:install
   ```

2. Create `.env` inside `ai-backend/` with the following values:
   - `HUGGINGFACE_API_KEY`
   - `OPENROUTER_API_KEY`
   - `OPENROUTER_MODEL` (optional, defaults to `google/gemini-pro`)
   - `PORT` (optional, defaults to `3000`)

3. Start the backend:
   ```bash
   npm run ai-backend:start
   ```

When the backend is running, the app will call:

- `POST /speech-to-text`
- `POST /format-diary`
- `POST /summarize`

If the backend is unavailable, the app may fallback to placeholder text for workflow testing.

## Next Step

The first implementation step is complete: app scaffold, navigation, initial UI, and PocketBase service stubs. Next we can add actual voice recording, transcription, and backend authentication flows.
