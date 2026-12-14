# PhantomTrace — AI Honeypot & Attacker Behavior Profiler

PhantomTrace is an active cyber-deception platform that deploys realistic decoy targets (`/admin` corporate portal, `/console` maintenance TTY, `/api/trap/env`, and `/api/v1/debug`) to lure, tarpit, and fingerprint attackers in real time. Instead of merely blocking traffic, it captures keystroke cadence, User-Agent signatures, header anomalies, and exploit payloads, running an instant **Fast-Identify Behavioral Profiling Engine** (`< 12ms`) and streaming forensic intelligence to a live SOC War Room dashboard.

## Architecture

```mermaid
flowchart LR
    A[Attacker / Scanner] -->|Credentials / SQLi / XSS| B["/admin Decoy Portal"]
    A -->|Shell Commands| C["/console Decoy TTY"]
    A -->|Secret Sweep| D["/api/trap/env & /api/v1/debug"]
    E["War Room Simulator"] -->|/api/simulate| F

    B -->|Silent Telemetry + Payload| F["Fast-Identify Profiler (lib/profiler.ts)"]
    C -->|Keystroke Cadence + Cmd| F
    D -->|Headers + Query Params| F

    F -->|SHA-256 ID + MITRE ATT&CK + Bot/Human| G["Ring-Buffer + JSON Store (lib/store.ts)"]
    G -->|Server-Sent Events /api/telemetry?stream=1| H["/ War Room SOC Dashboard"]
    G -->|Optional LLM Enrichment| I["Gemini / OpenAI API"]
```

## Key Features

- **Dual-Mode Experience**:
  - **`/` (The War Room)**: Live SOC Command Dashboard featuring real-time SSE streaming, animated SVG threat-vector arc map, Top Threat Telemetry strip, Fast-Identify forensic drawer, one-click attack simulation bar, and downloadable STIX 2.1 forensic bundles.
  - **`/admin` (Deceptive Corporate Target)**: Appears as *NexusCorp Internal Infrastructure Portal v4.2* with zero mention of PhantomTrace. Silently captures typing speed (`WPM`), inter-keystroke latency (`ms`), paste events, headless/WebDriver flags, and credentials while applying a realistic 1.2s tarpit delay and shard timeout errors.
  - **`/console` (Deceptive Maintenance TTY)**: Interactive fake gateway shell that logs post-exploitation commands (`cat .env`, `whoami`, `curl 169.254.169.254`) with keystroke dynamics.
  - **`/api/trap/env` & `/api/v1/debug` (Canary Secret Endpoints)**: Serve realistic canary AWS/DB/JWT tokens while logging `T1552 Unsecured Credentials` and path-traversal probes.
- **100% Zero-Key Out-of-the-Box Operation**: Runs a deterministic `< 12ms` heuristic & pattern profiling engine offline. Optionally set `GEMINI_API_KEY` or `OPENAI_API_KEY` to enable on-demand deep LLM threat narrative enrichment.
- **Persistent Telemetry**: In-memory ring buffer backed by `data/telemetry.json` so captured attacks survive page refreshes.

## Local Setup

```bash
npm install
npm run dev
```

Open:
- **SOC War Room Dashboard**: `http://localhost:3000`
- **NexusCorp Decoy Portal**: `http://localhost:3000/admin`
- **NexusCorp Maintenance Shell**: `http://localhost:3000/console`
- **Canary `.env` Endpoint**: `http://localhost:3000/api/trap/env`

### Optional AI Enrichment

Create `.env.local` (optional):

```env
GEMINI_API_KEY=your_gemini_key_here
# or
OPENAI_API_KEY=your_openai_key_here
```

## Production Build

```bash
npm run build
npm run start
```

## Deployment (Vercel / Render)

- **Vercel**: Push this repository to GitHub and import into Vercel (Next.js App Router auto-detected). Note that serverless deployments use the in-memory ring buffer when the filesystem is read-only; add `GEMINI_API_KEY` or `OPENAI_API_KEY` in Project Environment Variables if desired.
- **Render**: Create a Web Service with Build Command `npm install && npm run build` and Start Command `npm run start`. For persistent `data/telemetry.json` across restarts on Render, attach a persistent disk mounted at `/app/data`.
