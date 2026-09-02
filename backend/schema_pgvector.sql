-- ==============================================================================
-- StudyMate AI - Supabase pgvector Setup Script
-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New query)
-- ==============================================================================

-- 1. Enable the pgvector extension for high-performance vector similarity search
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Create the document_chunks table to store text chunks, metadata, and embeddings
CREATE TABLE IF NOT EXISTS public.document_chunks (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    document_id BIGINT NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    embedding VECTOR(384), -- 384 dimensions matching all-MiniLM-L6-v2 embeddings
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Create index for fast document lookup and cascading operations
CREATE INDEX IF NOT EXISTS document_chunks_document_id_idx 
ON public.document_chunks(document_id);

-- 4. Create HNSW index for ultra-fast vector cosine similarity search
CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx 
ON public.document_chunks 
USING hnsw (embedding vector_cosine_ops);

-- 5. Create the vector search function (RPC) for RAG semantic search in Chat & Study Tools
CREATE OR REPLACE FUNCTION match_document_chunks (
    query_embedding VECTOR(384),
    match_count INT DEFAULT 5,
    filter_document_id BIGINT DEFAULT NULL,
    filter_unit_id BIGINT DEFAULT NULL,
    filter_client_id TEXT DEFAULT NULL
) 
RETURNS TABLE (
    id BIGINT,
    document_id BIGINT,
    content TEXT,
    metadata JSONB,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
#variable_conflict use_variable
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.document_id,
        dc.content,
        dc.metadata,
        1 - (dc.embedding <=> query_embedding) AS similarity
    FROM public.document_chunks dc
    JOIN public.documents d ON d.id = dc.document_id
    WHERE (filter_document_id IS NULL OR dc.document_id = filter_document_id)
      AND (filter_unit_id IS NULL OR d.unit_id = filter_unit_id)
      AND (filter_client_id IS NULL OR d.client_id = filter_client_id)
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;
