set -e
mkdir -p ingest logs eval
cat > ingest/config.yaml <<'YAML'
# Ingest settings for the Pallet Reach support assistant
sources:
  - path: manuals/
    types: [pdf]
parser:
  engine: pdf-text
  ocr: false
  skip_pages_without_text: true
chunking:
  strategy: by_heading
  max_tokens: 400
  overlap_tokens: 40
embedding:
  model: embed-large-v2   # switched from embed-base-v1 on 2026-12-15
index:
  store: vecstore
  hybrid: false
YAML
cat > logs/ingest-2026-12-15.log <<'LOG'
2026-12-15T02:00:11Z start ingest sources=manuals/ files=7
2026-12-15T02:00:14Z manuals/x100-user-guide.pdf pages=88 parsed=88 skipped=0 chunks=212
2026-12-15T02:00:19Z manuals/x100-service.pdf pages=140 parsed=140 skipped=0 chunks=377
2026-12-15T02:00:26Z manuals/x200-user-guide.pdf pages=96 parsed=96 skipped=0 chunks=241
2026-12-15T02:00:41Z manuals/x200-service.pdf pages=240 parsed=212 skipped=28 chunks=523
2026-12-15T02:00:41Z WARN manuals/x200-service.pdf skipped pages 213-240 (no text layer)
2026-12-15T02:00:47Z manuals/x300-user-guide.pdf pages=102 parsed=102 skipped=0 chunks=260
2026-12-15T02:00:52Z manuals/safety-notices.pdf pages=14 parsed=14 skipped=0 chunks=31
2026-12-15T02:00:58Z manuals/warranty.pdf pages=22 parsed=22 skipped=0 chunks=48
2026-12-15T02:01:03Z done chunks_total=1692 embedded=1692 embed_model=embed-large-v2
LOG
cat > eval/failing_questions.jsonl <<'J'
{"q": "What does error E-4417 mean on the X200?", "gold_doc": "x200-service.pdf", "gold_page": 218}
{"q": "X200 shows E-4420, what should I check?", "gold_doc": "x200-service.pdf", "gold_page": 218}
{"q": "Meaning of fault code E-4502 on an X200 conveyor", "gold_doc": "x200-service.pdf", "gold_page": 224}
{"q": "How do I clear E-4503?", "gold_doc": "x200-service.pdf", "gold_page": 224}
{"q": "E-4611 on X200 with the lift motor", "gold_doc": "x200-service.pdf", "gold_page": 231}
{"q": "X200 error E-4612 after firmware update", "gold_doc": "x200-service.pdf", "gold_page": 231}
{"q": "What does the amber blink code 3-1-2 mean on the X200", "gold_doc": "x200-service.pdf", "gold_page": 236}
{"q": "X200 E-4701 sensor fault", "gold_doc": "x200-service.pdf", "gold_page": 238}
{"q": "Which fuse protects the X200 lift circuit?", "gold_doc": "x200-service.pdf", "gold_page": 226}
{"q": "X200 reset procedure for E-4800 series", "gold_doc": "x200-service.pdf", "gold_page": 240}
{"q": "What is the torque for the X200 roller bracket?", "gold_doc": "x200-service.pdf", "gold_page": 141}
{"q": "Can the X300 run on 110V?", "gold_doc": "x300-user-guide.pdf", "gold_page": 12}
J
cat > eval/recall_by_type.csv <<'CSV'
question_type,n,recall_at_5_embed_base_v1,recall_at_5_embed_large_v2
error_code,40,0.28,0.30
procedure,60,0.81,0.83
specification,35,0.74,0.77
safety,15,0.87,0.87
CSV
cat > CHANGELOG-ops.md <<'MD'
- 2026-12-15 switched embedding model to embed-large-v2 to fix error-code questions
- 2026-12-08 added eval/recall_by_type.csv
MD
