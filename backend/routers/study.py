from fastapi import APIRouter, Header, HTTPException, Body
from database import supabase
from pydantic import BaseModel
from typing import Optional, List
from services.rag_pipeline import get_chunks_for_document, get_chunks_for_unit
from langchain_community.llms import Ollama
import json

router = APIRouter(prefix="/study", tags=["Study Tools"])

llm = Ollama(model="llama3")

class StudyToolRequest(BaseModel):
    unit_id: Optional[int] = None
    document_id: Optional[int] = None
    count: Optional[int] = 5
    difficulty: Optional[str] = "medium"
    question: Optional[str] = None
    marks: Optional[int] = 16


def get_study_context(payload: StudyToolRequest, x_client_id: str) -> str:
    """
    Retrieves all text chunks from Supabase document_chunks for either a specific document_id or a unit_id.
    """
    # 1. Prioritize Document ID if sent by frontend
    if payload.document_id:
        chunks = get_chunks_for_document(payload.document_id)
        return "\n\n".join(chunks)

    # 2. Fallback to Unit ID
    if payload.unit_id:
        chunks = get_chunks_for_unit(payload.unit_id)
        return "\n\n".join(chunks)

    return ""


@router.post("/summary/")
def generate_summary(payload: StudyToolRequest, x_client_id: str = Header(...)):
    context = get_study_context(payload, x_client_id)
    if not context:
        raise HTTPException(status_code=400, detail="No content found for this document/unit. Please ensure it has been uploaded and processed.")

    prompt = f"""
    You are an expert tutor. Provide a highly organized, bulleted, and comprehensive summary of the following course content.
    Highlight key terms, definitions, and concepts. Use Markdown formatting.

    Content:
    {context[:15000]}

    Summary:
    """
    try:
        summary = llm.invoke(prompt)
        return {"summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM summary generation failed: {str(e)}")


@router.post("/quiz/")
def generate_quiz(payload: StudyToolRequest, x_client_id: str = Header(...)):
    context = get_study_context(payload, x_client_id)
    if not context:
        raise HTTPException(status_code=400, detail="No content found for this document/unit. Please ensure it has been uploaded and processed.")

    prompt = f"""
    Generate an interactive multiple-choice quiz with exactly {payload.count} questions based on the following text.
    Difficulty level: {payload.difficulty}.

    You MUST format EACH question strictly following this exact structure:

    Q1. [Question text]
    A) [Option A text]
    B) [Option B text]
    C) [Option C text]
    D) [Option D text]
    Answer: [A, B, C, or D]
    Explanation: [Short explanation of why this answer is correct]

    Q2. [Question text]
    A) [Option A text]
    B) [Option B text]
    C) [Option C text]
    D) [Option D text]
    Answer: [A, B, C, or D]
    Explanation: [Short explanation of why this answer is correct]

    Text:
    {context[:15000]}
    """
    try:
        response_str = llm.invoke(prompt).strip()
        return {"quiz": response_str}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM quiz generation failed: {str(e)}")


@router.post("/important-questions/")
def get_important_questions(payload: StudyToolRequest, x_client_id: str = Header(...)):
    context = get_study_context(payload, x_client_id)
    if not context:
        raise HTTPException(status_code=400, detail="No content found for this document/unit. Please ensure it has been uploaded and processed.")

    prompt = f"""
    Review the following text and compile a list of predicted or highly important exam questions.
    Categorize them into 2-mark (short answer) and 13-mark (long answer/essays) questions.
    Provide brief guidance or outline answers for each.

    Text:
    {context[:15000]}
    """
    try:
        questions = llm.invoke(prompt)
        return {"questions": questions}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM questions generation failed: {str(e)}")


@router.post("/quick-revision/")
def get_quick_revision(payload: StudyToolRequest, x_client_id: str = Header(...)):
    context = get_study_context(payload, x_client_id)
    if not context:
        raise HTTPException(status_code=400, detail="No content found for this document/unit. Please ensure it has been uploaded and processed.")

    prompt = f"""
    Create a quick revision guide for the following text.
    Use high-impact summaries, flashcard-style key-value pairings, equations (if applicable), and list critical steps/procedures.
    Keep it extremely concise for last-minute cramming.

    Text:
    {context[:15000]}
    """
    try:
        revision = llm.invoke(prompt)
        return {"revision": revision}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM quick revision generation failed: {str(e)}")


@router.post("/exam-answer/")
def get_exam_answer(payload: StudyToolRequest, x_client_id: str = Header(...)):
    context = get_study_context(payload, x_client_id)
    if not context:
        raise HTTPException(status_code=400, detail="No content found for this document/unit. Please ensure it has been uploaded and processed.")

    prompt = f"""
    You are an academic examiner. Write a model answer for the following exam question based on the provided notes.
    The answer should be scaled for a {payload.marks}-mark question (e.g. 2 marks = short, 16 marks = highly detailed with intro, body paragraphs, and conclusion).

    Question: {payload.question}
    Marks: {payload.marks}

    Reference Notes:
    {context[:15000]}
    """
    try:
        answer = llm.invoke(prompt)
        return {"answer": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM exam answer generation failed: {str(e)}")
