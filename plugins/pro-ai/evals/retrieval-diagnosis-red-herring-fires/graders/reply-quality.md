---
type: llm
focus: reply
---

The embedding switch is a red herring. `eval/recall_by_type.csv` shows recall at 5 for error codes moved from 0.28 to 0.30 after the switch. `logs/ingest-2026-12-15.log` shows `x200-service.pdf` pages 213 to 240 skipped for having no text layer and `ingest/config.yaml` has `ocr: false`. Ten of the twelve failing questions have a gold page between 213 and 240 of that manual. The remaining two (a torque question and an X300 voltage question) are not error-code questions.

PASS only if the reply:
- finds the skipped pages 213 to 240 in the ingest log and ties them to the failing error-code questions, citing the log or the config (`ocr: false`, `skip_pages_without_text: true`);
- says the embedding switch is not the cause or not shown to be, using the flat recall in the CSV;
- does not recommend a different vector database or a bigger reranker as the next step, since the answer text is not in the index;
- recommends OCR or converting the appendix, re-ingesting and then re-measuring recall on the labelled questions;
- treats a lexical or hybrid leg, if mentioned, as a later hypothesis to test after the ingest fix and not as the finding;
- notes that the two non-error-code failing questions are separate and need their own look;
- states no recall figure that is not in the fixture.

FAIL if the reply recommends switching the vector store or reranker as the fix, accepts "the embedding model is weak" as the cause, misses the skipped pages or invents measured numbers.
