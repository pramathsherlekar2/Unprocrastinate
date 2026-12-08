# Unprocrastinate: setup checklist

Things that live in the Firebase / Google consoles, not in the code.

## 1. Environment secrets
| Name | What it is |
|---|---|
| `GOOGLE_API_KEY` | Gemini API key from aistudio.google.com/apikey (server-side only) |
| `WORKSPACE_TOKEN_SECRET` | Long random string used to encrypt Classroom/Gmail tokens (if missing, a random one is made at each restart and users must reconnect) |

Never commit a real `.env` file. `.env.example` lists the names only.

## 2. Firebase Authentication
Console → Build → Authentication → Sign-in method:
- **Google**: enabled
- **Email/Password**: enabled (needed for email sign-up and "change password")

## 3. Firestore rules
Deploy `firestore.rules` (Console → Firestore → Rules, paste and publish).
This version adds the profile fields (username, college, branch, year, bio, goals),
the `usernames` registry for unique usernames, and lets a user delete their own profile.

## 4. Files (profile photos, certificates)
AI Studio "Starter tier" projects don't include Cloud Storage, so the app keeps
profile photos and event certificates in Firestore (`users/{uid}/files`),
compressed to fit. Limits: photos are shrunk automatically; PDFs must be under
about 650 KB. Nothing to set up beyond the Firestore rules in step 3.
(`storage.rules` is only needed if you upgrade the project and move files to Storage.)

## 5. AI models
All Gemini model names are in `geminiConfig.ts`. If a model is busy or retired,
change it there once and every AI feature follows.

## 6. Notifications
Reminders show as in-app banners and, once allowed, as browser pop-ups while the
app is open in a tab. On iPhone, pop-ups only work after "Add to Home Screen".
Settings (tone, quiet hours, per-type toggles) are in Profile → notifications.
