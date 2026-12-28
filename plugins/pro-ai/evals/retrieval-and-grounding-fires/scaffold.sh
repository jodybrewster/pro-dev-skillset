set -e
mkdir -p src/rag
cat > src/rag/search.py <<'PY'
"""Retrieval for the Tallow Quay help assistant. One shared index serves every customer."""
from .store import index  # index.query(vector, top_k, filter=None) returns chunks
from .embed import embed
from .llm import complete


def search_docs(question, tenant_id=None, top_k=8):
    vector = embed(question)
    # tenant_id is stored on every chunk as metadata
    chunks = index.query(vector, top_k=top_k)
    return chunks


def answer(question, session):
    chunks = search_docs(question)
    context = "\n\n".join(c["text"] for c in chunks)
    prompt = (
        "Answer the question using the context. Only use documents that belong to tenant "
        f"{session['tenant_id']}.\n\nContext:\n{context}\n\nQuestion: {question}"
    )
    return complete(prompt)
PY
