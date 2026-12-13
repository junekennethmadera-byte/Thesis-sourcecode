# External Services Activation Checklist

The application has adapters and fail-safe checks for the services below. Do not commit any secret to `.env.example`, source control, screenshots, or chat.

## 1. Local NLP (default) and optional OpenAI

The supplied configuration uses `AI_PROVIDER=local` and
`AI_ALLOW_PAID_SERVICES=false`. Keep these settings for no paid AI requests.
Docker builds download the public MiniLM model into the image. For native Node,
run `npm run ai:prepare` once, then `npm run ai:check` to verify real inference
with outbound HTTP blocked. No OpenAI key or credits are required in local mode.
Run `npm run reindex:search` for existing records after changing providers.
See [local NLP setup and limits](../search-engine/README.md).

OpenAI is retained only as an optional adapter. It requires an explicit change
to `AI_PROVIDER=openai` AND `AI_ALLOW_PAID_SERVICES=true` (including overriding the
local-only Compose settings), a valid `OPENAI_API_KEY`, and available API credits.
Do not enable this when the deployment must avoid paid AI services.
`OPENAI_EMBEDDING_MODEL` defaults to `text-embedding-3-small`.

Only when OpenAI is explicitly enabled, classification uses the same key with `OPENAI_CLASSIFICATION_MODEL=gpt-6.1-terra`
(the default). The project/key must have access to the Responses API and the
chosen model. A configured key or passing configuration check does not prove
provider access. Test a synthetic title/abstract using **Analyze Manuscript**;
confirm a category and tags appear under **Semantic Classification**, with the
manually selected department unchanged. A provider-access failure displays
**Unavailable** and requires checking the key and project/model permissions.
Use adviser-labeled institutional samples to evaluate accuracy separately.

## 2. ClamAV

Install ClamAV using the institution-approved Windows/Linux package, update virus definitions, and configure the absolute path to `clamscan` in `CLAMSCAN_PATH`. Set `MALWARE_SCAN_REQUIRED=true`. Upload a known-clean test PDF and a harmless security-test sample approved by the administrator; confirm clean files pass and detections are rejected.

## 3. External plagiarism provider

Disabled in local-only mode, including when old credentials remain configured.
Internal comparison, local possible-paraphrase flagging, and free public-abstract
comparison work without this adapter. Full-web/provider-database coverage is not
claimed. Chapter 1-3 does not mandate a third-party provider; see the scope note in
`IMPLEMENTATION_CHECKLIST.md`. A later paid-provider rollout requires cost authorization,
`AI_ALLOW_PAID_SERVICES=true`, an approved HTTPS `PLAGIARISM_API_URL`, and its
credential in `PLAGIARISM_API_KEY`. Set `EXTERNAL_PLAGIARISM_REQUIRED=true` if it must
be a production gate. The adapter sends `{ text }` and accepts `similarity`,
`originality`, and `report`/`matches`. Confirm permission to send thesis content.

## 4. Password-reset delivery

Configure an approved mail/security service webhook in `PASSWORD_RESET_WEBHOOK_URL`. The application stores only a hash of the reset token, never the token itself. Test delivery, expiry, single-use behavior, and session revocation before enabling production mode.

## 5. Usability respondents

Recruit separate student-researcher, faculty-reviewer, and administrator participants. Obtain participation consent, run the tasks in `docs/USABILITY_EVALUATION.md`, anonymize results, and attach the signed evaluator summary. The software cannot generate valid respondent evidence without real participants.

Run the final gate:

```bash
npm run config:check
npm test
```

The local deployment does not require paid-provider checks to be true. Other
production safeguards still apply. Verify `/api/health/ready` and actual inference,
and report outstanding paper requirements (including external plagiarism) separately.
