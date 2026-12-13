# Similarity and possible paraphrase checking

The application now compares manuscript passages against accessible repository
manuscripts and available public scholarly abstracts. MiniLM performs all semantic
comparison locally. No OpenAI or paid plagiarism API is enabled.

## Actual comparison coverage

- The public Crossref API receives only bounded title and keyword search terms.
  PDF bytes, manuscript body, authors and adviser details are not sent by this
  source-lookup feature. Existing citation lookup is a separate feature.
- Up to six abstracts from the Crossref search results are retrieved. References
  without usable abstracts are not counted as checked text. DOI links accompany
  external matches. Set `PUBLIC_SOURCE_LOOKUP=false` to disable public lookup.
- Up to eight repository candidates are selected using the existing lexical
  overlap ranking. Student-facing reports only include sources the student can
  access. Background reports use archived sources and the submitter's approved
  manuscripts. Reanalysis excludes the manuscript's own repository record.
- The first 100,000 source characters are divided into sentence/chunk passages,
  with up to 80 words per passage. Passages shorter than eight normalized words
  are omitted. At most twelve passages are sampled across the eligible input,
  and four passages per candidate source are compared. Counts and truncation are
  reported. This bounds CPU work on modest school hardware and limits coverage.
- Normalized containment identifies exact passage matches. Otherwise a local
  cosine similarity of at least 0.78 flags a possible paraphrase for review.
  This provisional threshold is not calibrated on school manuscripts. Shared
  topics, quotations, negation and citations can cause false positives or misses.
- Reports show submitted/source excerpts and the actual sampled passage numbers.
  Human review determines whether attribution is adequate or plagiarism occurred.

## Scores and failure behavior

The report's similarity value is the percentage of sampled words in flagged
passages. The complementary percentage is labeled **unflagged sampled text**.
Neither percentage proves whole-document originality. Heatmap cells now reflect
measured passage matches instead of the former generated display pattern.

No comparable sources produces `No comparable sources`, with no originality percentage.
Network failures produce an explicit unavailable external status. Model failure
preserves exact matching with a partial-analysis notice. These failures do not
activate a paid provider. Uploaded text is preferred when extractable, with
metadata used when PDF text is unavailable. Existing OCR page limits also apply.

## Verification and paper alignment

Run `node scripts/check-similarity.js` for the real local model smoke check with
network blocked during semantic comparison. Add `--public` for a live Crossref
lookup and exact-match check against a returned abstract. `npm test` includes
no-source, external outage, model failure, evidence, privacy and sampling checks.
Browser checks verified evidence rendering, HTML escaping, no-source display and
measured heatmap cells. Synthetic checks demonstrate behavior, not institutional
accuracy. Faculty-labeled duplicates, paraphrases, cited quotations, same-topic
negatives and mixed-language manuscripts are needed for actual evaluation.

Completed capabilities are internal similarity, possible paraphrase flagging,
external comparison within public-abstract coverage, and citation-reference
consistency checking (see `CITATION_CONSISTENCY.md`). Crossref is a metadata API,
not a dedicated plagiarism-provider API. The proposal PDF says "Integration with
plagiarism detection APIs" without naming a vendor or requiring payment. The
final Chapter 1-3 DOCX does not mandate third-party API integration; the user chose
that functional scope. Do not list a paid provider as a Chapter 1-3 blocker.
The wording difference between documents remains for adviser reconciliation.
No subscription was purchased and no broad web/full-text coverage is claimed.

Sources are [Crossref REST API documentation](https://www.crossref.org/documentation/retrieve-metadata/rest-api)
and [access and authentication](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication).
