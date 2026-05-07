# 🎙️ AI Voice Diary

An advanced, AI-powered Voice Diary application that captures spoken thoughts, transcribes them in real-time, extracts core structures (mood, sentiment, summary, and themes), and synchronizes them seamlessly with a Go-powered backend.

Built with **React Native (Expo)** on the frontend and a **unified Go + PocketBase** service on the backend with integrated local/cloud AI pipelines.

---

## 🚀 Core Features

- **🎙️ Real-time Streaming Transcription**: Captures spoken words via high-performance WebSocket audio streaming or HTTP multipart uploads.
- **🧠 Structured AI Formatting**: Uses local/cloud LLMs to automatically format rough speech transcripts into coherent narrative entries, complete with descriptive titles, main points, and summaries.
- **📊 Emotional Intelligence Analytics**: Identifies sentiment, extracts moods, and registers an exact "mood score" for your timeline dashboard.
- **🏷️ Dynamic Categories Management**: Complete backend-synced categories classification supporting CRUD operations directly inside the writing screen.
- **✨ Personal Mood Customization**: Beyond predefined base moods ("Happy", "Calm", "Anxious", "Sad", "Energetic"), users can fully manage, add, and filter entries by custom personal moods.
- **🌓 Seamless Dark & Light Mode Support**: Responsive design syncing beautifully with the system theme or manually toggleable via a custom context provider.
- **📤 Native Share & Text Export**: Native share sheet integration to easily export formatted diaries or stories to external apps or copy them to your clipboard.
- **🔐 Passwordless OTP Authentication**: High-security, friction-free login using PocketBase OTP authentication.

---

## 🗺️ System Architecture

The application is structured into two main parts: a responsive React Native client and a single-binary Go + PocketBase AI microservice.

```mermaid
graph TD
    A[React Native App] -->|WebSocket Audio Stream / HTTP| B[Go AI & Auth Server]
    A -->|GraphQL/REST SDK| C[(PocketBase Database)]
    B -->|Whisper Engine| D[faster-whisper Python Virtualenv]
    B -->|Deep Insights / Formatting| E[OpenRouter API / LLM Gateway]
    C -->|Auto Bootstrapping| F[Database Schema, Seed Data & ACLs]
```

---

## 📁 Codebase Directory Layout

```
├── App.tsx                     # React Native App entry and Navigation setup
├── app.json                    # Expo config & app metadata
├── pb_app/                     # Unified Go backend and PocketBase service
│   ├── main.go                 # Database bootstrapping, seeding, ACL schema, & custom routing logic
│   ├── server.log              # Real-time backend logs
│   └── .env                    # AI gateway and OpenRouter settings
└── src/                        # Client source code
    ├── components/             # Reusable UI components (Icons, Modals, Share button)
    ├── contexts/               # React Contexts (AuthContext, ThemeContext)
    ├── hooks/                  # Custom Hooks (useCategories, useAudio)
    ├── navigation/             # AppNavigator & BottomTabNavigator definitions
    ├── screens/                # UI Screens (HomeScreen, EntryScreen, RecordScreen, TimelineScreen)
    ├── services/               # Api services (pocketbase.ts, aiService.ts, audioService.ts)
    └── store/                  # Client state management (Zustand store)
```

---

## 🛠️ Quick Start Guide

### 1. Prerequisites

- **NodeJS** (v18 or higher)
- **Go** (v1.21 or higher)
- **Python** (v3.10+ for local Whisper transcription)
- **Cocoapods** (if building for iOS locally)

---

### 2. Setting Up the Backend (`pb_app/`)

The backend is built as an extensible Go binary powered by PocketBase. It handles user state, structured entries, custom configurations, and orchestrates the AI pipelines.

1.  **Navigate to the backend directory**:

    ```bash
    cd pb_app
    ```

2.  **Set up the local Whisper transcription engine**:

    ```bash
    python3 -m venv .venv
    source .venv/bin/activate
    pip install faster-whisper
    ```

3.  **Configure Environment Variables**:
    Create a `.env` file inside `pb_app/`:

    ```ini
    # OpenRouter configurations
    OPENROUTER_API_KEY=your_openrouter_api_key_here
    OPENROUTER_MODEL=google/gemini-2.5-pro   # Optional, defaults to gemini-pro

    # Transcription configurations
    LOCAL_MODEL=Systran/faster-whisper-tiny.en # Optional, whisper model size
    ```

4.  **Run the Go application**:

    ```bash
    go run main.go serve
    ```

    Alternatively, using yarn task scripts defined in root:

    ```bash
    yarn pocketbase:start
    ```

5.  **Access the Admin Dashboard**:
    Open [http://localhost:8090/\_/](http://localhost:8090/_/) to monitor user profiles, entries, categories, and moods.

---

### 3. Setting Up the Frontend (Root Directory)

The client is optimized for both Android and iOS targets using Expo development client/Expo Go.

1.  **Install dependencies**:

    ```bash
    yarn install
    # or
    npm install
    ```

2.  **Start the React Native Packager**:

    ```bash
    yarn start
    # or
    npx expo start
    ```

3.  **Launch on Emulators or Devices**:
    - **iOS Simulator**: Press `i`
    - **Android Emulator**: Press `a` (Ensure emulator is running)
    - **Physical Device**: Scan the QR code inside the Expo terminal using the Expo Go app.

---

## 🧠 AI Processing pipelines

### Real-Time Speech-to-Text

The client streams live audio buffers over a secure WebSocket channel to the `/ws/transcribe` endpoint. The Go backend directs the buffer into the local `faster-whisper` Python model, yielding instantaneous partial transcript offsets which are pushed back to the UI in real time.

### Diary Entry Formatting (`/format-diary`)

Once transcription is complete, the plain-text transcript is processed through the cloud LLM Gateway. The LLM processes the unstructured raw speech stream and returns a strictly typed JSON structure containing:

- `title`: A dynamic, context-aware headline.
- `content`: Elegantly punctuated, structured body paragraphs.
- `summary`: A short, high-level summary paragraph.
- `mood`: Associated mood key.
- `mood_score`: Emotional intensity score (1 to 10).

---

## 🔒 Security & ACL Configuration

The `moods`, `categories`, and `diary_entries` collections enforce strict Row-Level Security (RLS) rules bootstrapped at runtime via the Go framework:

- **Public Access**: Base/global seeds (user-relation set to empty `""`) can be read by anyone.
- **User Space Access**: Authenticated users can read, update, and delete their own custom entries/categories/moods.
- **Rule Format**: `user = '' || user = @request.auth.id`

### AI Configuration

The backend handles speech transcription locally (via Whisper) and text formatting / summarization via OpenRouter.

Environment variables for the `pb_app`:

- Create a `.env` file in `pb_app/` with:
  - `OPENROUTER_API_KEY` – your OpenRouter API key.
  - `OPENROUTER_MODEL` – (optional) defaults to `google/gemini-pro`.
  - `LOCAL_MODEL` – (optional) defaults to `Systran/faster-whisper-tiny.en`.
