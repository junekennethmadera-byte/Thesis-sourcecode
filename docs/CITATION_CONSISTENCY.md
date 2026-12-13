# Citation consistency checking

Implemented December 12, 2026. This is local, offline screening; it does not call
OpenAI, charge credits, or upload manuscript text to a citation-checking service.

## Using the report

Upload a readable manuscript PDF and click **Analyze Manuscript**, or analyze an
archived manuscript. The **Citation Consistency Check** appears in the submission
and AI tools views. It shows detected citations, matched citations, reference-entry
counts, findings, and expandable matched evidence. Re-analyze reports produced
before this feature to populate it. New reports retain citation results in the
existing per-account last-analysis storage. Background analysis and revision
reports also include `citationConsistency` in the stored AI report.

The check does not require other theses in the repository: it compares the
manuscript's own citations with its own reference list. Title/abstract-only
analysis is marked **Manuscript text needed**, never a completed citation check.

## Supported patterns and findings

- APA-style author-year parenthetical and narrative citations, grouped sources,
  `et al.`, two authors, year suffixes, `n.d.`, organization abbreviations, and
  accented/compound surnames.
- Common MLA-style author-page citations; narrative page-only citations when a
  single referenced author is identified in the preceding context.
- Bracketed numbered citations, lists and bounded ranges against explicitly
  numbered references.
- Missing references, mismatched years, uncited reference candidates, duplicate
  entries/DOIs, ambiguous author/year matches, and unparsed entries.

Reference headings must be on their own line: **References**, **Bibliography**, or
**Works Cited**. Wrapped entries are joined. Reference text is excluded from
in-text citation counting; an Appendix heading ends the reference section.
An uncited bibliography entry is a review suggestion, not automatically an error.

## PDF extraction and limits

Native PDF.js extraction now handles compressed text and preserves line boundaries
across pages. Existing OCR remains the fallback for image-only PDFs. Native
extraction is bounded to 500 pages/about 2 million characters. Missing text on
pages, capped OCR, or parser limits produce partial coverage rather than a fully
consistent result. Parser limits are 2 million characters, 1,000 references, and
5,000 citation occurrences; the UI shows up to 50 findings and 30 matched examples.

This is not a complete APA/MLA style validator or verification that cited works
exist. Title-only citations, unusual layouts, footnotes, multi-column reading
order, repeated headings, OCR errors, and ambiguous authors may require manual
review. A clean report means no inconsistency was detected in recognized forms,
not that every citation in the document has been proved correct.

## Verification

- `npm test`: 34 tests passed, including 10 citation fixtures and a real compressed
  two-page PDF with references on page two. The PDF check blocks network calls.
- Browser checks: Analyze flow, findings without plagiarism comparison sources,
  escaped reference text, desktop/mobile layout, saved result restoration, and
  isolation between accounts passed.
- `node scripts/check-similarity.js`: actual local MiniLM paraphrase positive and
  unrelated negative passed with zero network requests.
- Actual Docker API: a synthetic PDF returned two matched citations and a
  consistent result; abstract-only input returned `not_assessed`. Readiness was
  `ready`, paid services remained disabled, and the temporary test session was
  removed. No real manuscript was uploaded for this check.

These controlled checks demonstrate implementation behavior. They are not a
school-specific accuracy percentage. Item 8 still requires adviser-reviewed,
labeled real manuscripts for precision/recall evaluation, plus usability and
target-server performance evaluation. Do not count fixture results as respondents
or claim they establish plagiarism-detection accuracy.
