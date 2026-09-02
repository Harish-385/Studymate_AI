from fastapi import APIRouter, Header, HTTPException, Body
from database import supabase
from pydantic import BaseModel
from typing import Optional, List
from services.rag_pipeline import search_db
from langchain_community.llms import Ollama
from langchain_core.prompts import PromptTemplate
import json

router = APIRouter(prefix="/chat", tags=["Chat"])

# Initialize Ollama model
llm = Ollama(model="llama3")

class CreateSessionSchema(BaseModel):
    title: str

class UpdateSessionSchema(BaseModel):
    title: str

class MessageSchema(BaseModel):
    content: str

# Prompt for Chat RAG with memory
chat_prompt_template = """
You are StudyMate AI, a helpful, friendly, and expert academic learning assistant.
Use the following pieces of context from the student's study materials, along with the conversation history, to answer the question at the end.

If you don't know the answer or if the context doesn't contain the answer, use your general knowledge, but clearly state that it is not in the uploaded study materials.

Conversation History:
{history}

Context from Uploaded Notes:
{context}

Student's Question: {question}
Answer:
"""
prompt = PromptTemplate.from_template(chat_prompt_template)

@router.get("/sessions/")
def get_sessions(x_client_id: str = Header(...)):
    res = supabase.table("chat_sessions").select("*").eq("client_id", x_client_id).order("created_at", desc=True).execute()
    return res.data

@router.post("/sessions/")
def create_session(session: CreateSessionSchema, x_client_id: str = Header(...)):
    res = supabase.table("chat_sessions").insert({
        "client_id": x_client_id,
        "title": session.title
    }).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create session.")
    return res.data[0]

@router.get("/sessions/{id}/")
def get_session(id: str, x_client_id: str = Header(...)):
    # 1. Fetch Session
    session_res = supabase.table("chat_sessions").select("*").eq("id", id).eq("client_id", x_client_id).execute()
    if not session_res.data:
        raise HTTPException(status_code=404, detail="Session not found.")
    
    # 2. Fetch Messages for this Session
    messages_res = supabase.table("chat_messages").select("*").eq("session_id", id).order("created_at", desc=False).execute()
    
    session = session_res.data[0]
    session["messages"] = messages_res.data
    return session

@router.patch("/sessions/{id}/")
def update_session(id: str, data: UpdateSessionSchema, x_client_id: str = Header(...)):
    res = supabase.table("chat_sessions").update({
        "title": data.title
    }).eq("id", id).eq("client_id", x_client_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Session not found.")
    return res.data[0]

@router.delete("/sessions/{id}/")
def delete_session(id: str, x_client_id: str = Header(...)):
    supabase.table("chat_sessions").delete().eq("id", id).eq("client_id", x_client_id).execute()
    return {"message": "Session deleted successfully"}

@router.post("/sessions/{session_id}/message/")
def send_message(session_id: str, payload: MessageSchema, x_client_id: str = Header(...)):
    # 1. Verify session ownership
    session_res = supabase.table("chat_sessions").select("*").eq("id", session_id).eq("client_id", x_client_id).execute()
    if not session_res.data:
        raise HTTPException(status_code=404, detail="Session not found.")

    # 2. Fetch recent conversation history
    history_res = supabase.table("chat_messages").select("role, content").eq("session_id", session_id).order("created_at", desc=False).limit(10).execute()
    history_str = ""
    for msg in history_res.data:
        history_str += f"{msg['role'].upper()}: {msg['content']}\n"

    # 3. Query Vector Database for relevant study document chunks
    question = payload.content
    print(f"RAG searching for question: {question}")
    search_results = search_db(question, top_k=3, client_id=x_client_id)

    
    context = ""
    sources = []
    for doc in search_results:
        context += doc.page_content + "\n---\n"
        source = doc.metadata.get("source", "Unknown Document")
        if source not in sources:
            sources.append(source)

    # 4. Generate answer with Ollama
    final_prompt = prompt.format(
        history=history_str,
        context=context,
        question=question
    )
    
    print("Generating response from llama3...")
    answer = llm.invoke(final_prompt)

    # 5. Save user message to database
    user_msg_res = supabase.table("chat_messages").insert({
        "session_id": session_id,
        "role": "user",
        "content": question
    }).execute()

    if not user_msg_res.data:
        raise HTTPException(status_code=500, detail="Failed to save user message.")

    # 6. Save assistant response to database
    assistant_msg_res = supabase.table("chat_messages").insert({
        "session_id": session_id,
        "role": "assistant",
        "content": answer,
        "sources": sources
    }).execute()

    if not assistant_msg_res.data:
        raise HTTPException(status_code=500, detail="Failed to save assistant response.")

    return {
        "user_message": user_msg_res.data[0],
        "assistant_message": assistant_msg_res.data[0]
    }
