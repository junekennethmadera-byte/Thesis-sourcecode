# Search and local NLP

The default is **local MiniLM inference**, not a paid API. `AI_PROVIDER=local`
and `AI_ALLOW_PAID_SERVICES=false` are also enforced in the supplied Compose
configuration. An existing OpenAI key does not enable any OpenAI requests.

## Installation

With Docker, `docker compose up -d --build` downloads the public model during
the image build. It is baked into the image and available to the non-root app
user. Runtime model downloads are disabled. Existing database volumes are kept.

For a native Node installation:

```powershell
npm.cmd ci
npm.cmd run ai:prepare
npm.cmd run ai:check
npm.cmd start
```

`ai:prepare` downloads about 24 MB of public, pinned model/tokenizer files from
Hugging Face. It needs internet during installation, no account or API key, and
verifies the ONNX weights SHA-256. `ai:check` runs actual synthetic inference
with HTTP/fetch requests blocked. It makes no manuscript or database changes.
Model files live in `models/minilm` (gitignored), or `LOCAL_AI_MODEL_DIR` for a
native installation. Keep that directory when installing on an offline server.

## Search and compatibility

- `local-embeddings.js` runs quantized `Xenova/all-MiniLM-L6-v2` on the CPU
  through Transformers.js. It produces normalized 384-dimensional embeddings.
- A single model session, one inference thread, serialized work, a 32-request
  queue limit, and a bounded in-memory cache limit server load. Desktops only
  need a browser; no model is installed on each desktop.
- Text is bounded to 100,000 characters and sampled into at most twelve
  100-word chunks across the text. Each chunk is truncated at 256 model tokens;
  chunk embeddings are averaged and normalized. This is an approximate document
  representation, not full-document reasoning.
- PostgreSQL stores vectors with a model/provider identifier. Search compares
  neural vectors only when their provider and dimensions match. Old OpenAI or
  word-count vectors retain lexical search until reindexing; they are never
  compared against incompatible MiniLM vectors.
- After switching providers, run `docker compose exec app npm run reindex:search`
  (or `npm.cmd run reindex:search` for native Node) to update existing records.
  This rebuilds derived search data, not manuscript files or workflow status.
- Docker Compose starts a single-node Elasticsearch service for the proposed
  search-engine stack. The app connects through `ELASTICSEARCH_URL` and stores
  the `mabini-theses` index on the `edata-elasticsearch` volume. Its lexical
  results complement local similarity scoring. PostgreSQL search remains a
  resilience fallback if Elasticsearch is temporarily unavailable.
- Autocomplete, category/year/status filters, pagination, and PDF/OCR extraction
  are retained. If embeddings are unavailable, ordinary search uses word counts
  and predefined synonyms unless `SEARCH_EMBEDDINGS_REQUIRED=true`.

## Classification

`classification.js` routes to `local-classification.js` by default. The local
classifier compares title, abstract, keywords, and an optional bounded PDF excerpt
against the five reference descriptions in `classification-taxonomy.js`.
Selected department, author names and adviser names are excluded from that input.
These descriptions are initial references to be reviewed by faculty, not an
institutionally trained classifier or a labeled evaluation dataset.

The best category is suggested only when cosine similarity is at least 0.30 and
exceeds the next category by at least 0.04. Otherwise the UI requests manual review.
These are provisional thresholds, not calibrated probabilities or accuracy scores.
Tags are extracted from supplied keywords and a small list of topic phrases
actually present in the text. Method labels require explicit matching wording;
ambiguous cases remain `Not specified`. This is not generative question answering.

Classification never overwrites the selected department. Tags are added only
when the user clicks **Add suggested tags to keywords**. Background analysis saves
the suggestion in `ai_report.semanticClassification`; no migration is needed.

MiniLM is primarily intended for English text. Validate performance on actual
faculty-labeled school manuscripts, particularly Filipino or mixed-language work,
before reporting accuracy. Synthetic smoke checks are not thesis evaluation data.

## Cost controls and optional OpenAI

No hosted inference service is called in local mode. There is no per-request AI
fee or AI subscription. Hardware, electricity, internet and any independently
contracted hosting/services are outside this software guarantee.

The OpenAI adapter is retained but requires **both** `AI_PROVIDER=openai` and
`AI_ALLOW_PAID_SERVICES=true`, plus a valid key and available credits. The supplied
Compose file deliberately overrides both switches to local/false. Enabling a paid
provider is an explicit administrator change; model failures never trigger a
switch to OpenAI. Reindex after any embedding model/provider change.

External plagiarism requests are also blocked while `AI_ALLOW_PAID_SERVICES=false`,
even if an endpoint/key exists. Internal n-gram similarity remains available.
This does **not** satisfy the proposal's external plagiarism/API requirement.
`EXTERNAL_PLAGIARISM_REQUIRED=true` can enforce that requirement for a later rollout;
it is off for the local-only deployment. Crossref bibliographic lookup remains
separate and uses its public API; it still requires internet.

The similarity report now additionally uses `similarity-analysis.js` for local
passage embeddings and `public-sources.js` for free Crossref abstract retrieval.
This public source lookup uses no credentials or paid-provider adapter. It sends
only title/keywords, compares text locally, and identifies its limited coverage.
See [comparison scope and verification](../docs/SIMILARITY_CHECKING.md). Dedicated
external plagiarism-provider integration remains a separate outstanding item.

`npm run config:check` reports configuration, not provider access or accuracy.
`/api/health/ready` actually probes local inference and identifies the active
provider and paid-service switch. Other production safeguards (JWT, malware
scanning, backups, reset delivery) remain in place.

Sources: [model](https://huggingface.co/Xenova/all-MiniLM-L6-v2),
[original model](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2),
[offline loading](https://huggingface.co/docs/transformers.js/custom_usage).
See `LOCAL_MODEL_NOTICE.md` and `MINILM-LICENSE.txt` for attribution/license.
