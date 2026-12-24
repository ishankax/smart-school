-- Book pages a person should check (11 Dec 2026): 1 = read by AI, or still uncertain after the OCR quality pass
-- (scripts/g613/quality_fix.py); 2 = checked by a reviewer in the review queue (imports never overwrite these).
ALTER TABLE doc_pages ADD COLUMN review INTEGER NOT NULL DEFAULT 0;
CREATE INDEX doc_pages_review ON doc_pages (review) WHERE review = 1;
