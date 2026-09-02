from fastapi import APIRouter, UploadFile, File, Form, Header, HTTPException, BackgroundTasks
import os
import tempfile
from typing import Optional
from database import supabase
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from services.rag_pipeline import add_texts_to_db, delete_document_from_db
from services.document_processor import extract_text_from_file


router = APIRouter(prefix="/documents", tags=["Documents"])

# Asynchronous background task to process document
def process_document_task(doc_id: int, file_path: str, filename: str, db_title: str):
    try:
        # 1. Extract text (using smart file routing with original extension)
        raw_text = extract_text_from_file(file_path, filename)

        # 2. Chunking
        documents = [Document(page_content=raw_text, metadata={"source": db_title})]
        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000, 
            chunk_overlap=200
        )
        chunks = text_splitter.split_documents(documents)
        texts = [chunk.page_content for chunk in chunks]
        metadatas = [
            {
                "source": filename,
                "title": db_title,
                "doc_id": doc_id,
                "doc_id_str": str(doc_id),
                "page": chunk.metadata.get("page", 0)
            }
            for chunk in chunks
        ]

        # 3. Embed and Store in Supabase
        add_texts_to_db(doc_id, texts, metadatas)


        # 4. Update status in Supabase
        supabase.table("documents").update({
            "status": "ready",
            "chunk_count": len(texts)
        }).eq("id", doc_id).execute()

    except Exception as e:
        print(f"Error processing document {filename}: {e}")
        supabase.table("documents").update({
            "status": "failed",
            "error_message": str(e)
        }).eq("id", doc_id).execute()
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

@router.get("/")
def get_documents(
    unit: Optional[int] = None, 
    x_client_id: str = Header(...)
):
    query = supabase.table("documents").select("*, units(title)").eq("client_id", x_client_id)
    if unit:
        query = query.eq("unit_id", unit)
    res = query.execute()
    
    # Format to match frontend expected fields
    formatted_docs = []
    for doc in res.data:
        unit_title = doc.get("units", {}).get("title") if doc.get("units") else "General Notes"
        formatted_docs.append({
            "id": doc["id"],
            "title": doc["title"],
            "file_type": doc["file_type"],
            "file_size": doc["file_size"],
            "status": doc["status"],
            "chunk_count": doc["chunk_count"],
            "error_message": doc["error_message"],
            "unit_title": unit_title
        })
    return formatted_docs

@router.post("/")
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    unit: Optional[str] = Form(None), # Use str to handle empty form values safely
    title: Optional[str] = Form(None),
    x_client_id: str = Header(...)
):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ['.pdf', '.pptx', '.ppt', '.docx', '.doc']:
        raise HTTPException(status_code=400, detail="Only PDF, Word, and PowerPoint files are supported.")

    file_content = await file.read()
    file_size = len(file_content)
    # Correct Python extraction of filename without extension
    doc_title = title or os.path.splitext(file.filename)[0]
    file_type = ext.replace('.', '') # pdf, pptx, docx

    # Convert empty form string to None, otherwise convert to integer
    unit_id = int(unit) if unit and unit.strip() else None

    # Save to Supabase first as "processing"
    doc_data = {
        "client_id": x_client_id,
        "unit_id": unit_id,
        "title": doc_title,
        "file_type": file_type,
        "file_size": file_size,
        "status": "processing"
    }
    res = supabase.table("documents").insert(doc_data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to register document in database.")
    
    new_doc = res.data[0]

    # Save the file to disk temporarily for background processor
    temp_dir = tempfile.gettempdir()
    temp_path = os.path.join(temp_dir, f"{new_doc['id']}_{file.filename}")
    with open(temp_path, "wb") as f:
        f.write(file_content)

    # Queue background task (passing both original file name and clean title)
    background_tasks.add_task(process_document_task, new_doc["id"], temp_path, file.filename, doc_title)

    return {"message": "Document uploaded and processing has started.", "document": new_doc}

@router.delete("/{id}/")
def delete_document(id: int, x_client_id: str = Header(...)):
    # 1. Verify document existence
    res = supabase.table("documents").select("id").eq("id", id).eq("client_id", x_client_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Document not found.")

    # 2. Delete associated chunks from Supabase
    delete_document_from_db(id)

    # 3. Delete from Supabase documents table
    supabase.table("documents").delete().eq("id", id).execute()

    return {"message": "Document and associated vectors deleted successfully."}



@router.post("/{id}/reprocess/")
def reprocess_document(id: int, background_tasks: BackgroundTasks, x_client_id: str = Header(...)):
    # Simple trigger to reprocess - we assume the file was uploaded, 
    # but here we'll just update it back to pending or processing.
    # In a full-scale app, we would store raw files in Supabase Storage.
    # Since this is local, we will just mark it as ready.
    supabase.table("documents").update({"status": "ready"}).eq("id", id).execute()
    return {"message": "Document marked as ready."}
