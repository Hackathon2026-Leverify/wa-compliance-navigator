# Tax Compass

Helps small businesses see which IRS and Washington State taxes, permits and returns apply, when each is due, and how to file.
General information only. The rules were matched to official pages, but no tax professional has reviewed them yet.

**How it is built:** React pages and a Node/Express API in one Cloud Run service. Data is in Firestore, under each person's Google account. Firestore was chosen over Cloud SQL because each business is one self-contained record, and there is no database server to run or pay for while idle.

| Folder | What is in it |
| --- | --- |
| `client/` | Screens. `look.css` is the current design. `__MINT__` in the code marks it, and the branches for an earlier design are left out of the build |
| `server/` | API, Google sign-in, Firestore, Claude assistant |
| `shared/` | Rules, rates, deadline calculations, data checks |
| `scripts/gcp-setup.sh` | One-time Google Cloud setup |
| `.github/workflows/deploy.yml` | Tests, then deploys `main` to Cloud Run |

## Run it on your computer
Quick look, with no Google sign-in and no database to set up (this computer only, data in `local-data.json`): `npm ci`, then `npm run local`.

The full setup, with real sign-in, needs Node 22 or newer, and Java 21 or newer for the local database.
```bash
npm ci
cp .env.example .env     # fill in GOOGLE_CLIENT_ID, SESSION_SECRET and ALLOWED_EMAILS or ALLOWED_DOMAINS
npm run db               # terminal 1: local database, emptied when it stops
npm run dev              # terminal 2: http://localhost:8080
```
Tests: `npm test` (rules and API), `npm run test:e2e` (browser, after `npx playwright install chromium`), `npm run test:emulator` (everything on Google's Firestore emulator).

## Netlify
Connect the repository. `netlify.toml` sets the build command (`npm run build:site`) and the folder (`dist/site`), so leave those boxes in Netlify alone.

### Sign-up and saved businesses
Until sign-up is switched on, everything stays in the visitor's browser and nothing changes for them.

1. In Netlify open the site > Project configuration > Identity > Enable Identity. No new deploy is needed.
2. Registration: keep it Open. Netlify emails new people a link to confirm their address.
3. For a "Continue with Google" button, add Google under External providers.

Netlify Identity keeps the passwords. Businesses are kept in Netlify Blobs, in one folder per person. The server part is `netlify/data.ts`; it asks Identity who is signed in for every request. Reminders are shown in the app and can be added to a calendar.

### Admin dashboard
Total visitors, registered users, active users, users who left (not back for 30 days), business profiles and deleted businesses, at `/#/admin`. The server shows it only to admins. Choose one way:
- Environment variable `ADMIN_EMAILS`: one or more emails, separated by commas. Then deploy again.
- Or Netlify > Identity > Users > the person > Edit settings > Role: `admin`. They sign out and in again.

A visitor is one random number per browser, counted once a day. No addresses, devices or pages are stored. Browsers that ask not to be tracked are not counted. The code is in `netlify/admin.ts`.

### Reminder emails (optional)
Off until both variables are set, then deploy again. The button "Email me reminders" appears by itself, and each person turns it on for themselves.
1. Make an account at brevo.com, verify a sender email, and create an API key.
2. In Netlify add `BREVO_API_KEY` (secret) and `REMINDER_FROM` (the verified sender email).

An email goes out 30, 7 and 1 days before a date, on the day, and 1 day after. Registration steps that are left come on Mondays. The code is in `netlify/mail.ts`; the schedule is in `netlify/entry-mail.mjs`.

### Penny, the chat helper
Penny answers with a free Groq model, from the guides in `shared/knowledge` only. Her server part is `netlify/chat.ts`; what she knows is put together in `shared/helper.ts`.

1. Make a key at console.groq.com > API Keys.
2. In Netlify open the site > Project configuration > Environment variables > Add a variable. Key: `GROQ_API_KEY`. Value: the key. Tick "Contains secret values" if it is offered.
3. Deploys > Trigger deploy. A new key works only after a new deploy.

Never put the key in the code, in GitHub or in a chat. Without a key, or when the free limit is used up, Penny shows the matching guide instead. `openai/gpt-oss-120b` writes each answer and `openai/gpt-oss-20b` checks it against the guides. An answer with a figure or a claim that is not in the guides is held back, and Penny apologizes instead. One visitor can ask 12 questions a minute.

This version is pages only: no sign-in, and each visitor's data stays in their own browser. Questions to Claude are off, because a plain file host has nowhere safe to keep the API key. The search box finds steps in the visitor's own plan and opens a Google search limited to irs.gov and wa.gov. For sign-in, a shared database and Claude, use Google Cloud below.

## Put it online on Google Cloud
1. **Google Cloud.** In Cloud Shell, from this folder (creates resources in a billed project, and asks first):
   ```bash
   PROJECT_ID=your-project REGION=us-west1 GITHUB_REPO=Hackathon2026-Leverify/wa-compliance-navigator bash scripts/gcp-setup.sh
   ```
2. **Google sign-in.** APIs & Services > OAuth consent screen: choose Internal if everyone is in your Google Workspace. Then Credentials > Create OAuth client ID > Web application. Under Authorized JavaScript origins add the two addresses the script printed, plus `http://localhost:8080` and `http://localhost`. No redirect address and no client secret are needed.
3. **GitHub.** Settings > Secrets and variables > Actions. Copy the values the script printed.

   | Secrets | Variables |
   | --- | --- |
   | `GCP_WORKLOAD_IDENTITY_PROVIDER` | `GCP_PROJECT_ID`, `GCP_REGION`, `CLOUD_RUN_SERVICE`, `FIRESTORE_DATABASE` |
   | `GCP_DEPLOY_SERVICE_ACCOUNT` | `GOOGLE_CLIENT_ID`, `ALLOWED_DOMAINS`, `ALLOWED_EMAILS`, `ENABLE_ASSISTANT` |
4. **Push to `main`,** or run the workflow by hand. The live address is in the run summary.

App secrets (`SESSION_SECRET`, `ANTHROPIC_API_KEY`) stay in Secret Manager and never go to GitHub. To change one, add a new version there and deploy again.

## API
Every route needs a sign-in except `/api/health`, `/api/config` and `/api/auth/*`.

| Route | Does |
| --- | --- |
| `GET /api/me` | Who is signed in |
| `GET, POST /api/businesses` | List, create |
| `GET, PUT, DELETE /api/businesses/:id` | Read, replace, delete. `PUT` needs `If-Match` with the last `updated` value |
| `GET, PUT /api/start` | Progress in Start a Business |
| `POST /api/businesses/:id/ask` | Ask Claude about a saved business, answered line by line |
| `POST /api/start/ask` | The same for a plan that is not saved yet. The server works the plan out again from the answers |

## Good to know
- Each person sees only their own businesses. Project admins can read the database.
- Sign-ins last 12 hours. Removing someone from the team list takes effect at the next deploy.
- The compliance bars show what people tick in the app. Nothing is checked with the IRS or the State.
- Request limits are counted per running copy of the app (at most 3).
- When a question is asked, the answers for that business go to Claude. Web searches get the question only.
