# AgentOS — Claude Agentic AI for Railway

Private, single-admin web workspace for an autonomous Claude agent. Built with TypeScript, Express, the official Claude Agent SDK, and Railway PostgreSQL.

## Included

- Web chat dashboard with login
- Claude Agent SDK agent loop with multi-step planning/tool use
- Built-in file tools and web research tools
- Persistent Claude conversation sessions in PostgreSQL
- Workspace files persisted under `/data/workspace` (attach a Railway Volume)
- Per-request budget and turn limits
- Dockerfile and Railway configuration
- No shell tool exposed to the agent by default

> This is an initial single-user deployment starter, not a multi-tenant SaaS. It does not execute arbitrary shell commands. The SDK's Bash tool is explicitly disabled to reduce risk on a shared hosting container.

## Requirements

- Anthropic API key from the Anthropic Console
- Railway account
- GitHub repository (recommended) or Railway CLI
- Railway project with a PostgreSQL service

Claude Agent SDK uses Anthropic API key authentication. It does not use a Claude.ai account login or subscription session.

## Run locally

Requires Node.js 22+ and a reachable PostgreSQL database.

```bash
cp .env.example .env
# Edit .env and set ANTHROPIC_API_KEY, ADMIN_PASSWORD, APP_SECRET, DATABASE_URL
npm install
npm run dev
```

Open `http://localhost:3000`.

For a local PostgreSQL instance, create a database named `agentos` and set `DATABASE_URL` accordingly.

## Deploy to Railway

### 1. Create the project

1. Push this folder to a private GitHub repository.
2. In Railway, create a new project.
3. Add a PostgreSQL database using **New → Database → PostgreSQL**.
4. Add a service from the GitHub repository.
5. Railway detects the root `Dockerfile` and builds the app.

### 2. Set service variables

In the app service → Variables, add:

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic Console API key |
| `ADMIN_PASSWORD` | A long, unique dashboard password |
| `APP_SECRET` | A random secret of at least 32 characters |
| `DATABASE_URL` | Reference the PostgreSQL service's `DATABASE_URL` |
| `NODE_ENV` | `production` |
| `CLAUDE_MODEL` | `sonnet` |
| `MAX_BUDGET_USD` | `0.20` |
| `MAX_TURNS` | `8` |
| `WORKSPACE_DIR` | `/data/workspace` |
| `CLAUDE_CONFIG_DIR` | `/data/.claude` (keeps SDK session files on the volume) |

Generate a secret locally:

```bash
openssl rand -hex 32
```

Use Railway's variable reference picker for `DATABASE_URL`, e.g. `${{Postgres.DATABASE_URL}}`. The exact service name depends on your project.

### 3. Add persistent workspace volume

In the app service → Volumes → Add Volume:

- Mount path: `/data` (stores both `/data/workspace` and `/data/.claude` session data)

This keeps files created by the agent between deployments. PostgreSQL stores the session mapping separately; the SDK session files are retained under `/data/.claude`.

### 4. Generate a domain

Open app service → Settings → Networking → Generate Domain. Visit the generated HTTPS domain and sign in using `ADMIN_PASSWORD`.

### 5. Verify

- Open `https://YOUR-DOMAIN/health`; expect `{"ok":true,...}`.
- Sign in to the dashboard.
- Ask the agent to research a topic and cite sources.
- Ask it to create a file in its workspace.
- Redeploy and confirm the conversation session can continue.

## Railway CLI alternative

From the project directory:

```bash
railway login
railway link
railway up
```

Configure the variables, database reference, and volume in the Railway dashboard.

## Cost controls

- Default model alias: `sonnet` (change `CLAUDE_MODEL` if needed).
- `MAX_BUDGET_USD=0.20` caps the SDK's estimated spend per request. Actual billing can exceed the threshold slightly.
- `MAX_TURNS=8` limits agentic round trips.
- `MAX_PROMPT_CHARS=12000` limits request size.
- Avoid leaving long-running tasks unattended. Monitor Anthropic usage and Railway resource usage.
- Railway hosting charges and Anthropic API charges are separate.

## Security notes

- Keep `ANTHROPIC_API_KEY`, `ADMIN_PASSWORD`, and `APP_SECRET` only in Railway Variables; never commit `.env`.
- Use a unique password and rotate it if exposed.
- Keep PostgreSQL private; do not generate a public database domain.
- The UI uses an HTTP-only, SameSite=Strict signed cookie.
- Agent tools are limited to file read/write/edit/search and web research. Bash, Task, NotebookEdit, and Computer are blocked.
- File tools operate with `/data/workspace` as the agent working directory. Do not mount sensitive host files into this directory.
- This starter is single-admin and intended for a trusted private workspace. Add rate limiting, CSRF protection, audit logs, and a proper approval queue before exposing it to multiple users or handling sensitive data.

## Troubleshooting

### `ANTHROPIC_API_KEY` missing / authentication error
Check the app service variables and ensure the key is from the Anthropic Console.

### Native CLI binary not found
The Agent SDK installs a platform-specific optional binary. Ensure npm optional dependencies are not disabled and the Docker build uses the supported `node:22-bookworm-slim` image.

### Database connection error
Check that the app's `DATABASE_URL` references the PostgreSQL service in the same Railway project.

### Workspace files disappear after redeploy
Attach a Railway Volume at `/data`.

### Agent responses are cut off
Increase `MAX_TURNS` or `MAX_BUDGET_USD` carefully. Higher values can increase API cost.

## Architecture

```text
Browser
  │ HTTPS
  ▼
Railway Web Service (Docker)
  ├── Express + TypeScript API
  ├── Static Web Dashboard
  ├── Claude Agent SDK
  │     ├── Read / Write / Edit
  │     ├── Glob / Grep
  │     └── WebSearch / WebFetch
  ├── /data/workspace (Railway Volume)
  └── Railway PostgreSQL
        └── chat_id ↔ Claude session_id
```

## Official references

- Claude Agent SDK overview: https://code.claude.com/docs/en/agent-sdk/overview
- TypeScript SDK reference: https://code.claude.com/docs/en/agent-sdk/typescript
- Railway Dockerfiles: https://docs.railway.com/builds/dockerfiles
- Railway PostgreSQL: https://docs.railway.com/databases/postgresql
