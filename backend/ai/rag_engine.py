import hashlib
import math
import re
from pathlib import Path
from typing import Any, Dict, List, Optional
import chromadb
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from config import settings
from logging_config import logger
from ai.llm_provider import get_openai_embeddings, invoke_llm_text

COLLECTION_NAME = "innowell_hr_policies"


class HybridSemanticEmbeddingFunction(EmbeddingFunction):
    """
    ChromaDB embedding function:
    - Uses OpenAI Embeddings when OPENAI_API_KEY is configured.
    - Uses a deterministic 384-dim feature-hashing vector locally when offline/without OpenAI key,
      preventing external ONNX downloads while enabling real cosine similarity search.
    """

    def __init__(self, dim: int = 384):
        self.dim = dim
        self._openai = get_openai_embeddings()

    def _local_embed(self, text: str) -> List[float]:
        vec = [0.0] * self.dim
        tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
        if not tokens:
            vec[0] = 1.0
            return vec
        # Unigrams + bigrams for strong lexical-semantic recall
        features = list(tokens) + [f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)]
        for feat in features:
            digest = hashlib.sha256(feat.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    def __call__(self, input: Documents) -> Embeddings:
        if self._openai is not None:
            try:
                return self._openai.embed_documents(list(input))
            except Exception as exc:
                logger.warning("OpenAI embeddings failed, falling back to local embeddings: %s", exc)
        return [self._local_embed(doc) for doc in input]


def _get_collection():
    persist_dir = Path(settings.CHROMA_PERSIST_DIR)
    persist_dir.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(persist_dir))
    embed_fn = HybridSemanticEmbeddingFunction()
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=embed_fn,
        metadata={"hnsw:space": "cosine"},
    )


def index_document_sections(
    doc_id: int,
    title: str,
    category: str,
    filename: str,
    sections: List[Dict[str, str]],
) -> int:
    """Chunk and upsert extracted document sections into ChromaDB with citation metadata."""
    if not sections:
        return 0

    splitter = RecursiveCharacterTextSplitter(chunk_size=750, chunk_overlap=120)
    ids: List[str] = []
    documents: List[str] = []
    metadatas: List[Dict[str, Any]] = []

    chunk_idx = 0
    for sec in sections:
        location = sec.get("location", "Section 1")
        chunks = splitter.split_text(sec.get("text", ""))
        for chunk in chunks:
            cleaned = chunk.strip()
            if not cleaned:
                continue
            ids.append(f"doc_{doc_id}_chunk_{chunk_idx}")
            documents.append(cleaned)
            metadatas.append(
                {
                    "doc_id": int(doc_id),
                    "title": title,
                    "category": category,
                    "filename": filename,
                    "location": location,
                }
            )
            chunk_idx += 1

    if not documents:
        return 0

    collection = _get_collection()
    # Delete any existing vectors for this doc_id first
    try:
        collection.delete(where={"doc_id": int(doc_id)})
    except Exception:
        pass
    collection.upsert(ids=ids, documents=documents, metadatas=metadatas)
    logger.info("Indexed %d chunks for HR document #%s (%s) in ChromaDB", len(documents), doc_id, title)
    return len(documents)


def delete_document_vectors(doc_id: int) -> None:
    try:
        collection = _get_collection()
        collection.delete(where={"doc_id": int(doc_id)})
    except Exception as exc:
        logger.warning("Failed deleting vectors for doc_id=%s: %s", doc_id, exc)


def get_rag_stats() -> Dict[str, Any]:
    try:
        collection = _get_collection()
        return {"indexed_chunks": collection.count(), "collection": COLLECTION_NAME}
    except Exception:
        return {"indexed_chunks": 0, "collection": COLLECTION_NAME}


def query_hr_policies(
    question: str,
    top_k: int = 4,
    category: Optional[str] = None,
) -> Dict[str, Any]:
    """Retrieve relevant policy chunks from ChromaDB and synthesize a grounded answer with citations."""
    collection = _get_collection()
    total_chunks = collection.count()
    if total_chunks == 0:
        return {
            "answer": "No HR policy documents are indexed in the knowledge base yet. Please upload HR policies under HR Documents & Policies.",
            "citations": [],
            "chunks_searched": 0,
        }

    where_filter = {"category": category} if category else None
    n_results = min(top_k, total_chunks)
    res = collection.query(
        query_texts=[question],
        n_results=n_results,
        where=where_filter,
        include=["documents", "metadatas", "distances"],
    )

    docs = (res.get("documents") or [[]])[0]
    metas = (res.get("metadatas") or [[]])[0]
    dists = (res.get("distances") or [[]])[0]

    citations: List[Dict[str, Any]] = []
    context_blocks: List[str] = []
    for idx, (doc_text, meta, dist) in enumerate(zip(docs, metas, dists), start=1):
        similarity = max(0.0, min(1.0, 1.0 - float(dist or 0.0)))
        title = meta.get("title", "HR Policy")
        location = meta.get("location", "Section")
        cat = meta.get("category", "Policy")
        citations.append(
            {
                "index": idx,
                "doc_id": meta.get("doc_id"),
                "title": title,
                "category": cat,
                "filename": meta.get("filename"),
                "location": location,
                "relevance": round(similarity * 100, 1),
                "excerpt": doc_text[:280] + ("..." if len(doc_text) > 280 else ""),
            }
        )
        context_blocks.append(f"[{idx}] Source: {title} ({location}, {cat})\n{doc_text}")

    context_joined = "\n\n".join(context_blocks)
    system_prompt = (
        "You are AI HRMS Portal Policy RAG Assistant. Answer the employee's question strictly using the provided "
        "policy excerpts. Cite sources inline using [1], [2], etc. Be concise, accurate, and corporate-professional."
    )
    user_prompt = f"Question: {question}\n\nRetrieved Policy Context:\n{context_joined}"
    llm_answer = invoke_llm_text(system_prompt, user_prompt, temperature=0.1, max_tokens=500)

    if not llm_answer:
        # Grounded extractive synthesis when LLM API key is not configured
        top_bullets = []
        for c in citations[:3]:
            top_bullets.append(f"• **[{c['index']}] {c['title']} ({c['location']}):** {c['excerpt']}")
        llm_answer = (
            "Based on AI HRMS Portal HR Policy documents, here are the relevant policy provisions:\n\n"
            + "\n".join(top_bullets)
        )

    return {
        "answer": llm_answer,
        "citations": citations,
        "chunks_searched": total_chunks,
    }
