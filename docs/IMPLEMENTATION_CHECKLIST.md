# Chapter 1-3 implementation checklist

Updated December 13, 2026. Checks indicate completed implementation or an actual
verification. Remaining evaluation and school deployment work are listed separately.

| # | Requirement | Completed | Remaining |
|---|---|---|---|
| 1 | Automatic classification | [x] Implemented local MiniLM classification and embeddings. Paid API calls disabled. | Accuracy evaluation will be added after the scheduled survey. |
| 2 | Plagiarism and paraphrase detection | [x] Internal comparison. [x] Local possible-paraphrase flagging with evidence. [x] Public-abstract comparison through Crossref. [x] Measured heatmap and no-source/outage handling. [x] Citation consistency report integrated with Analyze and background processing. | Implemented for the Chapter 1-3 scope with documented source/style limits. Accuracy evaluation will be added after the scheduled survey. |
| 3 | Encrypted backups | [x] Completed for the user's selected two-folder local setup. Encryption, 24-hour schedule, checksum/archive verification, successful isolated restore of 13 tables, logs and keep-all retention. | School deployment is tracked under item 7. Both backup folders remain on the same computer. |
| 4 | OAuth 2.0 | [x] JWT and Google/Firebase integration. [x] Firebase project configuration, redirect start, backend token verification, local session creation, and invalid-token rejection verified. | [ ] One manual sign-in with an authorized Google account in the school deployment. |
| 5 | Citations and metadata | [x] Crossref lookup and APA/MLA formatting. [x] Basic metadata extraction. [x] Citation-reference matching for supported author-year, author-page and numbered forms, with missing/year/duplicate/uncited/ambiguous findings and saved reports. | [ ] Context-based recommendations and metadata accuracy improvements. Accuracy evaluation will be added after the scheduled survey. Unsupported citation formats require manual review. |
| 6 | Analytics visualization | [x] Chart.js integration and rendering/interaction tests. [x] Dashboard metric cards and AI/plagiarism summary cards aligned to the approved UI. | No remaining integration item identified in this audit. |
| 7 | CI/CD and deployment | [x] Local Docker app/database and backup service. [x] Restart policies. | [ ] CI/CD pipeline. [ ] Actual school-server deployment and validation. |

The backup folders are on the same computer at the user's request. No paid API,
cloud storage account, or subscription was enabled. See `BACKUP_OPERATIONS.md`
for local restore evidence and operational limits.

Scope correction: the proposal PDF, page 3, says "Integration with plagiarism
detection APIs". The final Chapter 1-3 DOCX specifies duplicate/paraphrased-content
detection, similarity/originality reports, and citation consistency; it does not
mandate a third-party or paid plagiarism API. The user selected the Chapter 1-3
scope. No dedicated external provider is an implementation blocker for that scope.
The difference between the documents should still be reconciled with the adviser.

See `CITATION_CONSISTENCY.md` for supported forms, actual checks, and limitations.

See `OAUTH_GOOGLE_SETUP.md` for the one remaining deployment check for item 4.

The usability/performance evaluation item is temporarily omitted from this active
checklist because the survey is scheduled for next week. Add it back after data
collection with the respondent count, SUS/SEQ results, and target-server tests.
