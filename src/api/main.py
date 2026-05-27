import os
import sys
import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Request
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from pydantic import BaseModel

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from db.database import get_db, init_db
from db.models import Conversation, Message, InferenceLog
from shared.llm_sdk import generate_response_stream

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    conversation_id: str
    message: str
    model: str = "gpt-3.5-turbo"

@app.get("/api/conversations")
async def list_conversations(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Conversation).order_by(desc(Conversation.updated_at)))
    return result.scalars().all()

@app.post("/api/conversations")
async def create_conversation(db: AsyncSession = Depends(get_db)):
    conv = Conversation(title="New Conversation")
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv

@app.get("/api/conversations/{conv_id}/messages")
async def get_messages(conv_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Message).where(Message.conversation_id == conv_id).order_by(Message.created_at))
    return result.scalars().all()

@app.post("/api/chat/stream")
async def chat_stream(req: ChatRequest, db: AsyncSession = Depends(get_db)):
    user_msg = Message(conversation_id=req.conversation_id, role="user", content=req.message)
    db.add(user_msg)
    
    ast_msg = Message(conversation_id=req.conversation_id, role="assistant", content="")
    db.add(ast_msg)
    
    await db.commit()
    await db.refresh(user_msg)
    await db.refresh(ast_msg)
    
    result = await db.execute(select(Message).where(Message.conversation_id == req.conversation_id).order_by(Message.created_at))
    msgs = result.scalars().all()
    
    openai_msgs = [{"role": m.role, "content": m.content} for m in msgs[:-1]]
    
    async def event_generator():
        streamed_text = ""
        async for chunk in generate_response_stream(
            model=req.model,
            messages=openai_msgs,
            session_id=req.conversation_id,
            message_id=ast_msg.id
        ):
            streamed_text += chunk
            yield chunk

        # Update DB message content safely via a detached session
        from db.database import AsyncSessionLocal
        async with AsyncSessionLocal() as session:
            final_msg = await session.get(Message, ast_msg.id)
            if final_msg:
                final_msg.content = streamed_text
                
            # also slightly update the conversation timestamp and title optionally
            final_conv = await session.get(Conversation, req.conversation_id)
            if final_conv and final_conv.title == "New Conversation":
                # Very simple title derivation
                final_conv.title = req.message[:30] + "..." if len(req.message) > 30 else req.message
                
            await session.commit()

    return StreamingResponse(event_generator(), media_type="text/plain")

@app.get("/api/metrics")
async def get_metrics(db: AsyncSession = Depends(get_db)):
    avg_latency = await db.execute(select(func.avg(InferenceLog.latency_ms)))
    total_requests = await db.execute(select(func.count(InferenceLog.id)))
    errors = await db.execute(select(func.count(InferenceLog.id)).where(InferenceLog.status == 'error'))
    
    models_dist = await db.execute(select(InferenceLog.model, func.count(InferenceLog.id)).group_by(InferenceLog.model))
    
    return {
        "average_latency_ms": avg_latency.scalar() or 0.0,
        "total_requests": total_requests.scalar() or 0,
        "total_errors": errors.scalar() or 0,
        "models": {row[0]: row[1] for row in models_dist.all()}
    }
