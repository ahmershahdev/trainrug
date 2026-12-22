# Setup and deployment

## Local setup

Install Node.js 22.13+ and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Select **Explore live demo** for synthetic data, or create an account with the local verification link. Local records persist in the Git-ignored `.local/` directory.

The optional local role fixtures use:

```sh
npm run seed:local
```

The seed command creates synthetic connected trainer/member and administrator records and writes randomly generated credentials to the ignored local fixture file. It always targets the local file store.

## MongoDB development

Start the optional MongoDB service.

```sh
docker compose up -d
```

Copy `.env.example` to `.env` and configure the local MongoDB connection. The default database name is `trainrung`. Set the administrator email before registering and verifying the administrator account. Additional privileged roles are assigned through restricted administration actions.

## Build, test and launch

```sh
npm run build
npm run preview
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:coverage
npm audit --omit=dev
```

The integration suite can target a real database by setting `TEST_MONGODB_URI`. Tests use an isolated randomly named database and remove the test database on completion. The browser test server runs on port 3002 with local fixture data and disabled live email/CAPTCHA providers.

To reproduce the local MongoDB stress, concurrency and application reinitialization verification in PowerShell:

```powershell
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017'
npm run test:stress
```

The harness uses an isolated database and synthetic member accounts, accepts only a loopback MongoDB URI, and prints phase latency and response measurements. See [Quality verification](../QUALITY.md) for the recorded results.

## Production requirements

`npm start` serves the optimized build and enforces production account and security configuration. See the [repository environment template](https://github.com/ahmershahdev/trainrug/blob/main/.env.example) for the configuration names.

| Area | Configuration |
|---|---|
| HTTP server | Listening port, optional bind host, HTTPS canonical origin and trusted proxy hop count |
| Database | Production MongoDB connection and database |
| Email | Resend verified sender and server-side sending key |
| Bot protection | Google reCAPTCHA v3 and v2 site/secret key pairs and v3 score threshold |
| Administrator | Verified bootstrap administrator email |
| Demo access | Optional production demo access, disabled by default |

Production refuses incomplete provider configuration and public Google test credentials. Store live credentials through the hosting platform's private environment settings. Live deployment also requires TLS, a correctly configured reverse proxy, MongoDB access controls, verified provider settings, monitoring, backup/restore and upstream DDoS mitigation.

## Rebuild instructional media

The generated WebP source contact sheets are in `assets/exercise-poses/`. All optimized media is already included in the repository.

```sh
python scripts/render-exercise-media.py
python scripts/render-exercise-media.py goblet-squat
```

Media generation requires Python with Pillow, FFmpeg and installed Node dependencies. The application build consumes the committed MP4, WebP and WebVTT outputs.

[Repository README](https://github.com/ahmershahdev/trainrug#readme)
