"""
StudyMate AI - ChromaDB to Supabase Migration Utility
Transfers any existing chunks & embeddings from ChromaDB directly into Supabase pgvector.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import supabase
from services.rag_pipeline import add_texts_to_db

def run_migration():
    print("=== Starting Migration from ChromaDB to Supabase ===")
    
    # 1. Verify Supabase document_chunks table exists
    try:
        supabase.table("document_chunks").select("id").limit(1).execute()
        print("✓ Supabase 'document_chunks' table verified.")
    except Exception as e:
        print("✗ Could not access 'document_chunks' table in Supabase.")
        print("  Please open your Supabase Dashboard > SQL Editor and run backend/schema_pgvector.sql first!")
        return

    # 2. Check if ChromaDB exists
    chroma_dir = os.path.join(os.path.dirname(__file__), "chroma_db")
    if not os.path.exists(chroma_dir):
        print("No local chroma_db folder found. Nothing to migrate.")
        return

    try:
        from langchain_chroma import Chroma
        from langchain_community.embeddings import HuggingFaceEmbeddings
        
        embedder = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        vector_store = Chroma(
            collection_name="studymate_documents",
            embedding_function=embedder,
            persist_directory=chroma_dir
        )
        data = vector_store.get()
        docs = data.get("documents", [])
        metadatas = data.get("metadatas", [])
        print(f"Found {len(docs)} chunks in local ChromaDB.")
        
        if not docs:
            print("No chunks to migrate.")
            return

        # Fetch all documents in Supabase
        res = supabase.table("documents").select("*").execute()
        supabase_docs = res.data or []
        doc_map = {}
        for d in supabase_docs:
            doc_map[d.get("title")] = d.get("id")
            if d.get("file_type"):
                doc_map[f"{d.get('title')}.{d.get('file_type')}"] = d.get("id")

        # Group chunks by document_id
        grouped = {}
        for text, meta in zip(docs, metadatas):
            src = meta.get("source") or meta.get("title")
            doc_id = meta.get("doc_id") or doc_map.get(src)
            if not doc_id and supabase_docs:
                # Fallback to closest match
                for d in supabase_docs:
                    if d.get("title") in str(src):
                        doc_id = d.get("id")
                        break

            if not doc_id:
                print(f"Skipping chunk with source '{src}' (no matching document in Supabase).")
                continue

            if doc_id not in grouped:
                grouped[doc_id] = {"texts": [], "metadatas": []}
            grouped[doc_id]["texts"].append(text)
            grouped[doc_id]["metadatas"].append(meta)

        # Insert into Supabase
        for doc_id, items in grouped.items():
            print(f"Migrating {len(items['texts'])} chunks for document_id {doc_id} to Supabase...")
            # Check if chunks already exist in Supabase
            existing = supabase.table("document_chunks").select("id").eq("document_id", doc_id).limit(1).execute()
            if existing.data:
                print(f"  Chunks already exist in Supabase for document_id {doc_id}. Skipping duplicate insertion.")
                continue
            add_texts_to_db(doc_id, items["texts"], items["metadatas"])

        print("=== Migration Completed Successfully! ===")
    except Exception as e:
        print(f"Migration error: {e}")

if __name__ == "__main__":
    run_migration()
