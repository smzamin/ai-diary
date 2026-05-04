# PocketBase Backend for AI Voice Diary

This folder contains local PocketBase configuration and schema guidance for the AI Voice Diary app.

## Run PocketBase locally

From the repository root:

```bash
cd pocketbase
docker compose up -d
```

PocketBase will be available at:

- Admin console: http://localhost:8090/_/#/collections
- API base URL: http://localhost:8090/api

Default admin credentials:

- Email: `admin@ai-diary.app`
- Password: `ChangeMe123!`

> Change the admin password before production and store it securely.

## Recommended collections

See `collections.md` for the first collection models used by the app.

## PocketBase integration

The app connects with PocketBase using the JavaScript SDK (`pocketbase`).

- Use `src/services/pocketbase.ts` to configure the connection.
- Set `POCKETBASE_URL` in environment variables if you need a non-local host.
- Use the collections described in `collections.md` for `users`, `diary_entries`, and `audio_files`.
