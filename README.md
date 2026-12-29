# Career Skill Navigator

**An AI career advisor for software engineering, grounded in a curated
knowledge base so it gives structured advice instead of made-up answers.**

**🚀 Live demo: [career-skill-navigator.vercel.app](https://career-skill-navigator.vercel.app/)**

> ⏳ The backend runs on Render's free tier, which sleeps after 15 minutes of
> inactivity. The first request after a quiet period can take 30–60 seconds
> while it wakes up. After that, responses are fast.

Try asking the advisor:

- *"What should I learn to get a backend job?"*
- *"I know Python. What should I learn next for machine learning?"*
- *"What's the difference between Docker and Kubernetes?"*

---

## Features

- **Browse 59 curated skills** across languages, backend, frontend, databases,
  AI/ML, DevOps, cloud and computer science fundamentals.
- **Explore learning paths.** Every skill lists its prerequisites, the skills
  it unlocks, an honest time estimate (at 10 hrs/week), real use cases, free
  resources and job-market relevance.
- **Chat with a grounded advisor.** Answers are generated only from the skills
  retrieved for your question, and each answer cites the skills it used.
- **Multi-turn conversations.** Follow-up questions keep their context.
- **$0 to run.** Every component is free tier or runs locally.

## Architecture

```mermaid
flowchart TD
    U([User's browser]) -->|HTTPS| FE["Next.js 14 frontend<br/>(Vercel)"]
    FE -->|"JSON API calls"| API["FastAPI backend<br/>(Render)"]

    API --> SK["GET /skills, GET /skills/{id}<br/>skill catalog"]
    API --> SE["POST /search<br/>semantic search"]
    API --> CH["POST /chat"]

    CH --> C{"Similarity cache<br/>cosine ≥ 0.92?"}
    C -->|"hit"| R([Cached answer + sources])
    C -->|"miss"| E["Embed query<br/>all-MiniLM-L6-v2 on ONNX Runtime"]
    E --> V[("ChromaDB<br/>59 skill embeddings")]
    V -->|"top-4 skills"| P["Build prompt:<br/>rules + retrieved skills + history"]
    P --> G["Groq API<br/>openai/gpt-oss-120b"]
    G --> S["Store in cache"]
    S --> R2([Grounded answer + sources])

    SE --> E
```

### How `/chat` works

1. **Cache check.** The question is embedded and compared with previously
   answered questions. A near-identical match (cosine similarity ≥ 0.92)
   returns the stored answer immediately, with no LLM call. Only standalone
   questions use the cache, because a follow-up like *"what after that?"*
   means something different in every conversation.
2. **Retrieve.** On a miss, ChromaDB returns the 4 skills whose embeddings are
   closest to the question.
3. **Ground.** Those skills go into the system prompt, which tells the model
   to answer *only* from that context.
4. **Generate.** Groq returns the answer, and the IDs of the retrieved skills
   come back as `sources`, so every response can be traced to the knowledge
   base.

### Why RAG instead of just asking an LLM?

A bare LLM gives different advice every time and can invent courses,
prerequisites or statistics. RAG limits the model to a knowledge base I
curated and checked, so answers stay consistent and on topic, and each one
shows which skills it used.

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS | Industry standard, typed end to end, fast to style |
| Backend | FastAPI (Python) | Async, Pydantic request validation, auto-generated API docs |
| Embeddings | all-MiniLM-L6-v2 on ONNX Runtime | Runs locally: no API cost, no rate limits, fits in 512MB |
| Vector DB | ChromaDB | Runs inside the backend process, so no extra infrastructure |
| LLM | `openai/gpt-oss-120b` via Groq | Free tier with no expiring credits |
| Cache | In-memory semantic cache (cosine similarity) | Same idea as a Redis cache, at zero cost for a single server |
| Testing | pytest, with the LLM mocked | 40 tests that run offline and cost nothing |
| Hosting | Vercel (frontend), Render (backend) | Both free tier; Render is configured as code in `render.yaml` |

## Engineering Challenges

Everything worked on my laptop. These are the problems that only showed up
when the app ran on its own in production, or under careful testing, and how
I fixed each one.

### 1. The backend didn't fit in Render's 512MB of RAM

**Problem:** `sentence-transformers` runs on PyTorch, a large machine-learning
framework. The backend measured about **540MB**, over the free tier's
**512MB** limit.

**Fix:** I switched to **ONNX Runtime**, which can only run models, not train
them, so it's far smaller. It runs the *same* model weights, so the embeddings
and search results didn't change. I also embed texts one at a time instead of
in batches of 32 (about **505MB → 236MB** in testing).

### 2. A fresh install crashed the backend on startup

**Problem:** My requirements didn't fix exact versions. On Render's clean
machine, pip installed `tokenizers` 1.0.0, which removed a method that
`chromadb` calls, and the server crashed on boot. My laptop still had an older
version, so the bug never showed up locally.

**Fix:** I **pinned every dependency** to the exact versions I tested with.
The same commit now installs the same way every time.

### 3. The AI model I built on was retired

**Problem:** I originally used Llama 3.3 70B. Groq retired it in August 2026,
so chat requests would fail.

**Fix:** I switched to `openai/gpt-oss-120b`, Groq's recommended replacement.
The model name lives in one place, so it was a **one-line change**.

### 4. Cold starts redid slow work, and the API's root URL returned a 404

**Problem:** Render's free tier has no permanent disk and sleeps when idle.
Each wake-up would have downloaded the ~80MB model and rebuilt the search
index on a slow CPU. Separately, opening the backend's main URL showed
FastAPI's default "404 Not Found".

**Fix:** The model download and index build now run in the **build step**
(`render.yaml`), so a waking server loads them ready-made. `GET /` now
describes the API and links to `/docs` and `/health`.

### 5. Follow-up questions could get another conversation's cached answer

**Problem:** The cache matched on question text alone. *"What should I learn
after that?"* could be answered from a completely different conversation.

**Fix:** Only standalone questions, with no history, read from or write to the
cache. Follow-ups always go to the model with their full context.

### 6. Searching for "backend jobs" found no backend skills

**Problem:** For *"What should I learn for backend jobs?"*, the top 4 results
included **none** of the 8 Backend skills, and FastAPI ranked **#15 of 59**.
"Backend" was the skill's category label, but the category wasn't part of the
text being embedded.

**Fix:** I added the category to the embedded text, and all 6 area-style test
queries then retrieved the right area. I also tested adding the skill *level*
and left it out: it helped "beginner" questions but made area questions
worse. I measured both options before choosing.

### 7. Edits to skills were silently ignored, but only on my laptop

**Problem:** The index rebuilt only if the *number* of skills changed, so
editing a skill's text left search using the old text. Render rebuilds on
every boot, so production was fine, and only the laptop I'd demo from was
wrong.

**Fix:** A **fingerprint (hash) of all indexed text** is stored with the
index. Any change to the content changes the fingerprint and triggers an
automatic rebuild.

## Project Structure

```
Career-Skill-Navigator/
├── render.yaml               # Render deployment config (build, start, health check)
├── backend/
│   ├── knowledge_base.py     # 59 curated skills: the single source of truth
│   ├── rag.py                # Embeddings (ONNX), ChromaDB index, semantic search
│   ├── cache.py              # In-memory semantic cache (cosine similarity)
│   ├── main.py               # FastAPI app: /, /health, /skills, /search, /chat
│   ├── requirements.txt      # Pinned production dependencies
│   ├── requirements-dev.txt  # Adds pytest for local development
│   └── tests/                # 40 pytest tests (LLM calls mocked)
└── frontend/src/
    ├── app/                  # Next.js pages: home, /skills/[id], 404
    ├── components/           # SkillGrid, SkillCard, SkillDetail, Chat, …
    └── lib/                  # Typed API client, shared types, useSkills hook
```

## Running Locally

You'll need Python 3.13+, Node.js 18+ and a free
[Groq API key](https://console.groq.com/keys).

### Backend

```bash
cd backend
python -m venv venv
venv/Scripts/activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements-dev.txt

cp .env.example .env           # then add your Groq API key

uvicorn main:app --reload      # API docs at http://127.0.0.1:8000/docs
```

The first start downloads the embedding model (~80MB) and builds the ChromaDB
index. Later starts reuse both, and the index rebuilds automatically whenever
the knowledge base changes.

### Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local   # points to http://localhost:8000 by default
npm run dev                        # open http://localhost:3000
```

## Testing

```bash
cd backend
python -m pytest
```

40 tests cover the knowledge base (schema, valid prerequisite links), the RAG
engine, the cache, CORS rules and every API endpoint. The Groq client is
mocked, so the suite runs offline and never spends API quota.

## Known Limitations & Future Work

- **The cache catches rewordings, not paraphrases.** At a 0.92 threshold it
  matches casing and punctuation variants, but *"skills for backend jobs"* and
  *"what backend skills should I learn"* score only about 0.85–0.87. Lowering
  the threshold doesn't help, because a *frontend* question scored higher
  (0.8765) than a real backend paraphrase (0.8735). The planned fix is to key
  the cache on the *retrieved skill IDs* instead of the raw question.
- **The cache is per-process and resets on restart.** That's fine for a single
  free-tier server. I designed the interface so Redis could replace it for
  multiple servers.
- **No rate limiting.** CORS restricts browser requests to the Vercel
  frontend, but CORS is enforced only by browsers, so scripts can still call
  `/chat` directly. Per-IP rate limiting would protect the Groq quota.
- **Cold starts on the free tier.** A paid instance, or a scheduled health
  ping, would keep the backend awake.
