-- Which spreadsheet import a school came from, so an import can be undone (27 Dec 2026).
ALTER TABLE orgs ADD COLUMN import_id TEXT;
-- Removing a school looks for its documents and for organisations under it; without these each removal reads both tables in full.
CREATE INDEX documents_org ON documents (org_id);
CREATE INDEX orgs_parent ON orgs (parent_id);
