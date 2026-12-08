"""Passing mind 단어 뽑기 서버.

글을 보내면 단어 목록을 돌려준다. 로그인한 사람(Firebase 토큰)만 쓸 수 있고,
받은 글은 저장하지도 로그에 남기지도 않는다.
"""
import os
from contextlib import asynccontextmanager

import jwt
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from auth import verify_firebase_token
from words import RULES_VERSION, extract_words, load_kiwi

PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "")
# 앱 주소들. 쉼표로 나눈다. 예: http://localhost:5173,https://xxx.web.app
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

MAX_TEXTS = 50  # 한 번에 받을 글 수
MAX_CHARS = 5000  # 글 하나의 길이


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not PROJECT_ID:
        raise RuntimeError("FIREBASE_PROJECT_ID 환경변수가 필요해요.")
    app.state.kiwi = load_kiwi()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


def current_user(authorization: str = Header(default="")) -> str:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="로그인이 필요해요.")
    try:
        return verify_firebase_token(token, PROJECT_ID)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="로그인을 다시 해 주세요.") from None


class WordsRequest(BaseModel):
    texts: list[str] = Field(max_length=MAX_TEXTS)


class WordsResponse(BaseModel):
    # texts와 같은 순서. 글마다 단어 목록 하나.
    words: list[list[str]]


@app.get("/health")
def health() -> dict[str, str]:
    """서버가 깨어 있는지 확인한다. 앱을 열 때 한 번 불러서 잠든 서버를 깨운다."""
    return {"status": "ok", "rules": RULES_VERSION}


@app.post("/words", response_model=WordsResponse)
def words(body: WordsRequest, _uid: str = Depends(current_user)) -> WordsResponse:
    if any(len(t) > MAX_CHARS for t in body.texts):
        raise HTTPException(status_code=413, detail="글이 너무 길어요.")
    kiwi = app.state.kiwi
    return WordsResponse(words=[extract_words(kiwi, t) for t in body.texts])
