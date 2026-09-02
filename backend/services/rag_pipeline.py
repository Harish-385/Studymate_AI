from langchain_community.embeddings import HuggingFaceEmbeddings
from database import supabase
from typing import List, Optional, Dict, Any

# 1. The Embedder
# Translates text into an array of 384 numbers (vector embedding) using HuggingFace all-MiniLM-L6-v2.
print("Loading Embedding Model (this might take a few seconds the first time)...")
embedder = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")


class SupabaseDocumentChunk:
    """Wrapper class mimicking LangChain Document object for backward compatibility."""
    def __init__(self, page_content: str, metadata: Optional[Dict[str, Any]] = None):
        self.page_content = page_content
        self.metadata = metadata or {}


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Embeds a list of text strings into 384-dimensional vector lists."""
    return embedder.embed_documents(texts)


def embed_query(query: str) -> List[float]:
    """Embeds a single query string into a 384-dimensional vector list."""
    return embedder.embed_query(query)


def add_texts_to_db(doc_id: int, texts: List[str], metadatas: Optional[List[Dict[str, Any]]] = None) -> int:
    """
    Takes text chunks for a document, generates pgvector embeddings, and saves them into Supabase document_chunks.
    """
    if not texts:
        return 0

    print(f"Generating embeddings for {len(texts)} chunks of doc_id {doc_id}...")
    embeddings = embed_texts(texts)

    records = []
    for i, (text, embedding) in enumerate(zip(texts, embeddings)):
        meta = metadatas[i] if metadatas and i < len(metadatas) else {}
        records.append({
            "document_id": doc_id,
            "content": text,
            "metadata": meta,
            "embedding": embedding
        })

    # Insert in batches into Supabase
    BATCH_SIZE = 50
    inserted_count = 0
    try:
        for i in range(0, len(records), BATCH_SIZE):
            batch = records[i:i + BATCH_SIZE]
            res = supabase.table("document_chunks").insert(batch).execute()
            if res.data:
                inserted_count += len(res.data)
        print(f"Successfully saved {inserted_count} chunks with pgvector embeddings to Supabase!")
        return inserted_count
    except Exception as e:
        print(f"Error saving chunks to Supabase document_chunks: {e}")
        print("NOTE: Please ensure you have executed backend/schema_pgvector.sql in your Supabase SQL Editor.")
        raise e


def search_db(
    query: str, 
    top_k: int = 3, 
    doc_id: Optional[int] = None, 
    unit_id: Optional[int] = None, 
    client_id: Optional[str] = None
) -> List[SupabaseDocumentChunk]:
    """
    Performs cosine similarity vector search using Supabase pgvector RPC.
    Falls back to text retrieval if RPC is not configured.
    """
    query_vector = embed_query(query)
    
    try:
        rpc_params = {
            "query_embedding": query_vector,
            "match_count": top_k,
            "filter_document_id": doc_id,
            "filter_unit_id": unit_id,
            "filter_client_id": client_id
        }
        res = supabase.rpc("match_document_chunks", rpc_params).execute()
        if res.data:
            chunks = []
            for item in res.data:
                content = item.get("content", "")
                meta = item.get("metadata") or {}
                meta["document_id"] = item.get("document_id")
                meta["similarity"] = item.get("similarity")
                chunks.append(SupabaseDocumentChunk(page_content=content, metadata=meta))
            return chunks
    except Exception as e:
        print(f"Supabase RPC match_document_chunks error: {e}")

    # Fallback: retrieve recent chunks for document or all documents
    try:
        query_builder = supabase.table("document_chunks").select("content, metadata, document_id")
        if doc_id:
            query_builder = query_builder.eq("document_id", doc_id)
        res = query_builder.limit(top_k).execute()
        return [
            SupabaseDocumentChunk(
                page_content=item.get("content", ""),
                metadata=item.get("metadata") or {"document_id": item.get("document_id")}
            )
            for item in res.data
        ]
    except Exception as e:
        print(f"Fallback chunk query error: {e}")
        return []


def get_chunks_for_document(doc_id: int) -> List[str]:
    """
    Retrieves all text chunks directly from Supabase for a given document.
    """
    try:
        res = supabase.table("document_chunks").select("content").eq("document_id", doc_id).order("id").execute()
        return [item["content"] for item in res.data if item.get("content")]
    except Exception as e:
        print(f"Error retrieving chunks for document {doc_id}: {e}")
        return []


def get_chunks_for_unit(unit_id: int) -> List[str]:
    """
    Retrieves all text chunks directly from Supabase for all ready documents in a unit.
    """
    try:
        docs_res = supabase.table("documents").select("id").eq("unit_id", unit_id).eq("status", "ready").execute()
        if not docs_res.data:
            return []
        
        doc_ids = [doc["id"] for doc in docs_res.data]
        res = supabase.table("document_chunks").select("content").in_("document_id", doc_ids).order("id").execute()
        return [item["content"] for item in res.data if item.get("content")]
    except Exception as e:
        print(f"Error retrieving chunks for unit {unit_id}: {e}")
        return []


def delete_document_from_db(doc_id: int):
    """
    Deletes all vector chunks associated with a specific document from Supabase.
    """
    try:
        supabase.table("document_chunks").delete().eq("document_id", doc_id).execute()
        print(f"Deleted Supabase document_chunks for document_id: {doc_id}")
    except Exception as e:
        print(f"Error deleting chunks from Supabase for doc {doc_id}: {e}")
