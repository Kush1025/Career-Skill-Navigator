# backend/main.py
#
# The FastAPI backend: skill browsing, semantic search, and the RAG-grounded
# chat endpoint. This is the only layer that talks to the LLM (Groq) — the
# frontend never sees an API key.

import os
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel

from cache import SimilarityCache
from knowledge_base import SKILLS, Skill
from rag import search

# WHY an explicit path instead of bare load_dotenv(): that variant searches
# from the current working directory, which differs between `uvicorn
# main:app` (run from backend/) and `pytest` (may run from the repo root).
# Anchoring to this file's directory makes .env loading independent of CWD.
load_dotenv(Path(__file__).parent / ".env")

app = FastAPI(title="Career Skill Navigator API")

# WHY an allow-list instead of "*": with "*", any website could make its
# visitors' browsers call /chat and burn through our Groq free-tier quota.
# Only the deployed frontend (and local dev) should be able to.
# WHY read it from an env var: the Vercel URL is deployment config, not code.
# Changing domains means editing one value on Render, with no commit.
# ALTERNATIVE: hardcode the Vercel URL. Works, but every domain change becomes
# a code change plus a redeploy.
# NOTE: CORS is enforced by browsers only. curl or a script can still call the
# API directly; it stops other *websites* from using it, not determined users.
DEFAULT_ALLOWED_ORIGINS = "http://localhost:3000"


def _parse_origins(raw: str) -> list[str]:
    """Split a comma-separated origin list, dropping blanks and trailing slashes.

    WHY strip "/": a browser sends `Origin: https://x.vercel.app` with no
    trailing slash, and CORS compares exactly, so a value pasted from the
    address bar (`https://x.vercel.app/`) would silently never match.
    """
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


ALLOWED_ORIGINS = _parse_origins(
    os.environ.get("ALLOWED_ORIGINS", DEFAULT_ALLOWED_ORIGINS)
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

_groq_client = Groq(api_key=os.environ["GROQ_API_KEY"])
# WHY gpt-oss-120b: Groq shut down our original model (llama-3.3-70b-versatile)
# in August 2026 and recommends this one. Hosted models do get retired, and the
# test suite can't notice because it mocks Groq: if /chat starts returning 500s,
# check https://console.groq.com/docs/deprecations first.
# ALTERNATIVE: qwen/qwen3.8-27b, which answered faster with similar quality.
_GROQ_MODEL = "openai/gpt-oss-120b"

_SKILLS_BY_ID: dict[str, Skill] = {skill["id"]: skill for skill in SKILLS}

_SYSTEM_PROMPT = (
    "You are a career advisor for software engineering skills. Answer ONLY "
    "using the skill information provided in the context below — if the "
    "context doesn't cover what the user asked, say so instead of guessing. "
    "Keep answers concise and reference specific skills by name."
)


class ChatMessage(BaseModel):
    # WHY Literal instead of str: history comes from the client, so an open
    # str let anyone send {"role": "system", ...} and inject instructions that
    # override _SYSTEM_PROMPT. Pydantic now rejects that with a 422.
    # ALTERNATIVE: filter out system messages silently in /chat — hides the
    # misuse instead of surfacing it, and every new caller must remember it.
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []


class ChatResponse(BaseModel):
    response: str
    sources: list[str]
    cached: bool


class SearchRequest(BaseModel):
    query: str
    top_k: int = 4


# WHY cache the whole ChatResponse instead of just the text: a cache hit used
# to return sources=[], so the same question showed sources the first time and
# none the second. Storing the full response makes hits indistinguishable
# from misses except for the `cached` flag.
_chat_cache: SimilarityCache[ChatResponse] = SimilarityCache()


def _build_context(skills: list[Skill]) -> str:
    """Render retrieved skills into plain text for the system prompt.

    WHY plain text instead of JSON: the model reads this as prose context,
    not structured data it needs to parse — JSON would waste tokens on
    punctuation the model doesn't need to reproduce.
    """
    blocks = []
    for skill in skills:
        blocks.append(
            f"- {skill['name']} ({skill['level']}, ~{skill['estimated_weeks']} weeks): "
            f"{skill['description']} Job relevance: {skill['job_relevance']}"
        )
    return "\n".join(blocks)


# WHY: Visitors who open the bare backend URL (e.g. from a resume link) would
# otherwise get FastAPI's default 404. This points them to the interactive docs.
# ALTERNATIVE: RedirectResponse("/docs"). Friendlier for humans, but a JSON
# reply keeps "/" a plain API response, which scripts and uptime pingers expect.
@app.get("/")
def root() -> dict[str, str]:
    """Describe the API and point visitors to the docs."""
    return {
        "name": "Career Skill Navigator API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/skills")
def get_skills() -> list[Skill]:
    return SKILLS


@app.get("/skills/{skill_id}")
def get_skill(skill_id: str) -> Skill:
    skill = _SKILLS_BY_ID.get(skill_id)
    if skill is None:
        raise HTTPException(status_code=404, detail=f"Unknown skill id '{skill_id}'")
    return skill


@app.post("/search")
def search_skills(request: SearchRequest) -> list[Skill]:
    return search(request.query, top_k=request.top_k)


@app.post("/chat")
def chat(request: ChatRequest) -> ChatResponse:
    # WHY only cache standalone questions: the cache key is the message text
    # alone, but a follow-up like "what should I learn after that?" means
    # something different in every conversation. Serving another user's
    # cached answer to it would be wrong. First questions are self-contained
    # AND are the ones that repeat across users, so they keep the benefit.
    # ALTERNATIVE: key the cache on message + history. Correct, but two
    # conversations almost never share identical history, so it would
    # practically never hit; it would just cost memory.
    use_cache = not request.history

    if use_cache:
        cached_response = _chat_cache.get(request.message)
        if cached_response is not None:
            # model_copy so we never mutate the stored entry's `cached` flag.
            return cached_response.model_copy(update={"cached": True})

    retrieved = search(request.message, top_k=4)
    context = _build_context(retrieved)

    messages = [{"role": "system", "content": f"{_SYSTEM_PROMPT}\n\nContext:\n{context}"}]
    messages.extend({"role": m.role, "content": m.content} for m in request.history)
    messages.append({"role": "user", "content": request.message})

    completion = _groq_client.chat.completions.create(
        model=_GROQ_MODEL,
        messages=messages,
    )
    response_text = completion.choices[0].message.content

    chat_response = ChatResponse(
        response=response_text,
        sources=[skill["id"] for skill in retrieved],
        cached=False,
    )
    if use_cache:
        _chat_cache.set(request.message, chat_response)
    return chat_response
