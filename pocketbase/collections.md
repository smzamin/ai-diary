# PocketBase Collection Schema

## users
- email (email, required)
- password (password, required)
- name (text)
- created (datetime)
- updated (datetime)

## diary_entries
- user (relation, required) → users
- title (text)
- content (text)
- summary (text)
- mood (text)
- mood_score (number)
- audio_recording (file)
- sentiment (text)
- created (datetime)
- updated (datetime)

## audio_files
- Optional collection for extended transcription workflow and file tracking
- user (relation, required) → users
- entry (relation) → diary_entries
- filename (text)
- file (file)
- transcription_status (text)
- created (datetime)

## settings
- user (relation, required) → users
- notifications_enabled (bool)
- share_templates (json)
- created (datetime)
- updated (datetime)

## Security
- Apply record rules so users can only read and write their own diary entries.
- Require authentication for all collections except public metadata.
