# Jarvis Local Assistant

A complete local Windows-friendly Jarvis-style assistant with:

- `backend/`: FastAPI service for chat orchestration, Google web search, LM Studio calls, and optional PostgreSQL + pgvector memory
- `frontend/`: Next.js command center with microphone input, browser speech synthesis, markdown rendering, and source sidebar
- `LM Studio`: local OpenAI-compatible model server on `http://localhost:1234/v1`

## Final Project Structure

```text
jarvis-agent/
|-- backend/
|   |-- .env.example
|   |-- requirements.txt
|   |-- app/
|   |   |-- __init__.py
|   |   |-- main.py
|   |   |-- api/
|   |   |   |-- __init__.py
|   |   |   `-- routes/
|   |   |       |-- __init__.py
|   |   |       |-- chat.py
|   |   |       |-- health.py
|   |   |       `-- memory.py
|   |   |-- core/
|   |   |   |-- __init__.py
|   |   |   |-- config.py
|   |   |   `-- logging.py
|   |   |-- schemas/
|   |   |   |-- __init__.py
|   |   |   |-- chat.py
|   |   |   |-- health.py
|   |   |   `-- memory.py
|   |   |-- services/
|   |   |   |-- __init__.py
|   |   |   |-- llm_service.py
|   |   |   |-- memory_service.py
|   |   |   |-- prompt_builder.py
|   |   |   `-- search_service.py
|   |   `-- utils/
|   |       `-- __init__.py
|   `-- scripts/
|       `-- init_memory.sql
|-- frontend/
|   |-- .env.local.example
|   |-- next-env.d.ts
|   |-- next.config.ts
|   |-- package.json
|   |-- tsconfig.json
|   |-- app/
|   |   |-- globals.css
|   |   |-- layout.tsx
|   |   `-- page.tsx
|   |-- components/
|   |   |-- ControlPanel.tsx
|   |   |-- ResponsePanel.tsx
|   |   |-- SourcesSidebar.tsx
|   |   |-- StatusPanel.tsx
|   |   `-- Visualizer.tsx
|   `-- lib/
|       |-- api.ts
|       |-- markdown.ts
|       |-- speech.ts
|       `-- types.ts
`-- README.md
```

## Hardware And Performance Guidance

This build is designed for Intel i5-class Windows laptops with `8GB-16GB RAM`, but inference is still resource-sensitive.

- Close heavy background apps before running the assistant: Teams, Slack, Docker Desktop, extra Chrome/Edge tabs, Adobe tools, local VMs, game launchers.
- Keep the laptop plugged in during longer sessions so CPU throttling is less aggressive.
- Use a flat, hard surface for airflow. Avoid beds, couches, or soft pads that trap heat.
- If the laptop gets hot or sluggish, reduce LM Studio context length to `2048`, reduce browser tabs, and disable memory search.
- Prefer CPU-only inference on integrated Intel graphics. Set GPU offload to `0` unless you have a dedicated NVIDIA GPU.

## Software Assumptions

- Windows 10 or 11
- Python `3.10+`
- Node.js LTS `18+` or `20+`
- LM Studio installed
- Local model served from `http://localhost:1234`

## LM Studio Configuration

Recommended local model for this setup:

- Model family: `Llama-3-8B-Instruct-GGUF`
- Quantization: `Q4_K_M`
- Context length: `2048` or `4096`
- GPU offload:
  - `0` for Intel iGPU / CPU-only systems
  - maximum practical value only if a dedicated NVIDIA GPU exists

Steps:

1. Open LM Studio.
2. Load your `Llama-3-8B-Instruct-GGUF` model.
3. Start the local server and confirm the OpenAI-compatible API is enabled.
4. Confirm `http://localhost:1234/v1/models` opens successfully in a browser.
5. If you also want optional memory embeddings, load an embedding-capable local model such as `nomic-embed-text-v1.5` in LM Studio or update `MEMORY_EMBEDDING_MODEL` to your local embedding model name.

## Backend Setup

Open PowerShell in the repo root:

```powershell
cd C:\Users\yoges\Desktop\yk-project\jarvis-agent\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Start the backend:

```powershell
cd C:\Users\yoges\Desktop\yk-project\jarvis-agent\backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Available endpoints:

- `GET /api/health`
- `POST /api/chat`
- `POST /api/memory/search`
- `POST /api/memory/insert`

### Sample Chat Request

```json
{
  "message": "What is the latest news about local AI models?",
  "use_memory": true
}
```

### Sample Chat Response

```json
{
  "answer": "Here is a concise summary with citations like [Example](https://example.com).",
  "sources": [
    {
      "title": "Example source",
      "url": "https://example.com",
      "snippet": "Short summary"
    }
  ],
  "metadata": {
    "memory_used": true,
    "search_used": true,
    "model": "llama-3-8b-instruct",
    "latency_ms": 1234
  }
}
```

## Optional PostgreSQL + pgvector Memory Setup

If you do not need memory retrieval, leave `MEMORY_ENABLED=false` and skip this section.

1. Install PostgreSQL locally.
2. Enable the `pgvector` extension in your PostgreSQL instance.
3. Create a database, for example `jarvis`.
4. Run the schema script:

```powershell
psql -U postgres -d jarvis -f C:\Users\yoges\Desktop\yk-project\jarvis-agent\backend\scripts\init_memory.sql
```

5. Update `backend/.env`:

```env
MEMORY_ENABLED=true
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/jarvis
MEMORY_TABLE_NAME=assistant_memory
MEMORY_TOP_K=3
MEMORY_MIN_SCORE=0.25
MEMORY_EMBEDDING_MODEL=nomic-embed-text-v1.5.Q4_K_M.gguf
```

You can then insert notes or project context through `POST /api/memory/insert`.

Example:

```json
{
  "content": "The billing dashboard project uses FastAPI, Next.js, and a blue analytics theme.",
  "metadata": {
    "project": "billing-dashboard",
    "tag": "project-note"
  }
}
```

## Frontend Setup

Open a second PowerShell window:

```powershell
cd C:\Users\yoges\Desktop\yk-project\jarvis-agent\frontend
npm install
Copy-Item .env.local.example .env.local
```

Start the frontend:

```powershell
cd C:\Users\yoges\Desktop\yk-project\jarvis-agent\frontend
npm run dev
```

Open:

- [http://localhost:3000](http://localhost:3000)

## Usage Flow

1. Start LM Studio and confirm the local API is live.
2. Start the FastAPI backend on port `8000`.
3. Start the Next.js frontend on port `3000`.
4. Open the app in Edge or Chrome.
5. Click `Listen` or press `Ctrl + Shift + Space`.
6. Speak or type your question.
7. The frontend sends the request to FastAPI.
8. The backend optionally checks memory, performs Google search, reranks the search results, builds context, and calls LM Studio.
9. The answer appears in the response panel, sources appear in the sidebar, and speech synthesis can read the answer aloud.

## Environment Variables

### `backend/.env`

Use `backend/.env.example` as the starting point.

Important variables:

- `LM_STUDIO_BASE_URL=http://localhost:1234/v1`
- `LM_STUDIO_MODEL=llama-3-8b-instruct`
- `SEARCH_MAX_RESULTS=3`
- `MEMORY_ENABLED=false`
- `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/jarvis`

### `frontend/.env.local`

Use `frontend/.env.local.example`:

```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
```

## Troubleshooting

### LM Studio not running

- Check that the local server is started inside LM Studio.
- Confirm `http://localhost:1234/v1/models` responds.
- Make sure the model name in `backend/.env` matches a loaded model.

### Search fails

- Google search scraping depends on outbound internet access and may need occasional selector updates if Google changes markup.
- If search times out, the backend still attempts a graceful answer path.
- Check firewall or proxy restrictions if search repeatedly fails.

### Microphone permission denied

- Allow microphone access in Edge or Chrome site settings.
- Reload the page after granting permission.
- If Web Speech API is unsupported, use typed input instead.

### Browser speech synthesis sounds wrong

- Edge often exposes better local English voices than Chrome.
- Refresh once after page load so the browser voice list fully populates.

### Backend unavailable from frontend

- Confirm FastAPI is running on `http://localhost:8000`.
- Confirm `NEXT_PUBLIC_BACKEND_URL` matches the backend origin.
- Check Windows Defender Firewall prompts on first launch.

### Memory DB disconnected

- Set `MEMORY_ENABLED=false` to keep the assistant running without memory.
- Confirm PostgreSQL is running and `DATABASE_URL` is correct.
- Confirm the `assistant_memory` table exists and `pgvector` is installed.

## Optimization Notes For Low-Resource Laptops

- Keep LM Studio context length at `2048` if latency or RAM pressure is high.
- Keep `SEARCH_MAX_RESULTS=3`; fetching more results increases token usage and latency.
- Keep prompts short and structured. The backend already uses a compact system prompt and context block.
- Disable memory by setting `MEMORY_ENABLED=false` if PostgreSQL is not essential.
- Use one browser window with very few tabs when running local inference.
- Avoid Docker Desktop while using CPU-only models on i5 laptops.
- Keep the UI lightweight; this project uses plain CSS and avoids heavy animation libraries.
- Avoid unnecessary rerenders by keeping state localized and using a simple component tree.

## Notes On Architecture

- Backend route handlers are in `backend/app/api/routes`
- Pydantic request/response models are in `backend/app/schemas`
- Search, memory, prompt composition, and LM Studio access live in `backend/app/services`
- Frontend API contracts live in `frontend/lib/types.ts`
- Browser speech handling lives in `frontend/lib/speech.ts`
- Markdown link extraction and source merging live in `frontend/lib/markdown.ts`

This repo is ready for local installation and development on Windows with minimal manual edits.
