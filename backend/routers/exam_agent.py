from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import os
import tempfile
from langchain_community.llms import Ollama
from langchain_core.prompts import PromptTemplate
from langchain_community.tools import DuckDuckGoSearchRun
from services.document_processor import extract_text_from_file



router = APIRouter(prefix="/exam", tags=["Exam Agent"])

# We initialize the search tool and our local model
search = DuckDuckGoSearchRun()
llm = Ollama(model="llama3")

# This is our powerful Agent prompt that forces it to act as an Exam Solver
exam_prompt_template = """
You are an expert academic tutor and exam solver. 
I am providing you with the text extracted from a Question Paper, some context from the internet, and specific instructions from the student.

Your strict job is to:
1. Extract ALL questions from the provided 'Question Paper Text'.
2. Provide a detailed, accurate answer for EACH question. Use the 'Web Search Context' to ensure accuracy.
3. Scale your answers based on the marks for the question (e.g. short answers for 2 marks, essays for 16 marks).
4. Apply the 'Student's Custom Instructions' to your answers where requested (e.g. adding diagrams, types, or architectures for specific questions).
5. Do NOT just analyze the search query. You MUST provide the full Answer Key for the paper.

Student's Custom Instructions: 
{custom_instructions}

Extracted Question Paper Text:
{paper_text}

Web Search Context:
{web_context}

Provide the fully formatted Answer Key for the entire paper below:
"""
prompt = PromptTemplate.from_template(exam_prompt_template)

@router.post("/solve")
async def solve_question_paper(
    file: UploadFile = File(...), 
    custom_instructions: str = Form("Please solve this question paper.")
):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ['.pdf', '.pptx', '.ppt', '.docx', '.doc']:
        raise HTTPException(status_code=400, detail="Only PDF, Word, and PowerPoint files are supported.")

    # 1. Save and extract the text from the document
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=ext)
    content = await file.read()
    temp_file.write(content)
    temp_file.close()

    try:
        print(f"Reading document: {file.filename}...")
        
        # Use our intelligent Vision/File Document Processor!
        paper_text = extract_text_from_file(temp_file.name, file.filename)

        # 2. Perform a Web Search based on the content to give the AI accurate context
        # We will extract a short summary of the paper text to use as a search query
        print("Searching the web for context...")
        # Since searching the whole paper text is too long, we ask the LLM to generate a quick search query first
        query_prompt = f"Write a 4-word search query to find answers for this topic: {paper_text[:500]}"
        search_query = llm.invoke(query_prompt).strip().replace('"', '')
        
        web_context = search.invoke(search_query)

        # 3. Build the massive prompt and solve!
        print("Solving the question paper based on custom instructions...")
        final_prompt = prompt.format(
            custom_instructions=custom_instructions,
            paper_text=paper_text,
            web_context=web_context
        )
        
        # This might take a minute or two depending on how fast your computer is
        answer_key = llm.invoke(final_prompt)

        return {
            "message": "Question paper solved successfully!",
            "custom_instructions_applied": custom_instructions,
            "answer_key": answer_key
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        os.remove(temp_file.name)
