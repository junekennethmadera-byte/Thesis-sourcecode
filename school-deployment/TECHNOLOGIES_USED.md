# Technologies Used

## Literal Technologies Used

Ito ang eksaktong technologies at packages na ginagamit ng kasalukuyang source
code, hindi mga possible alternatives:

| Technology | Exact version/configuration |
|---|---|
| Node.js | 22 (Docker base image `node:22-bookworm-slim`) |
| Express | 5.1.0 |
| PostgreSQL | 16 (`postgres:16-alpine`) |
| Elasticsearch server | 9.2.0 (`docker.elastic.co/elasticsearch/elasticsearch:9.2.0`) |
| Elasticsearch Node client | `@elastic/elasticsearch` 9.5.1 |
| React | 19.3.1 |
| React DOM | 19.3.1 |
| Vite | 8.3.8 |
| Chart.js | 4.6.3 |
| Firebase Web SDK | 11.0.2, `firebase-app-compat.js` and `firebase-auth-compat.js` |
| JWT | `jsonwebtoken` 9.0.2 |
| Password hashing | `bcryptjs` 3.0.2 |
| Local NLP/embeddings runtime | `@huggingface/transformers` 4.3.2 |
| Local NLP model | `Xenova/all-MiniLM-L6-v2`, quantized ONNX model, pinned revision |
| PDF text extraction | `pdfjs-dist` 6.5.438 |
| OCR | `tesseract.js` 7.0.0 |
| Database driver | `pg` 8.16.3 |
| Environment configuration | `dotenv` 16.4.7 |
| Container orchestration | Docker Compose |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## Application Stack

| Layer | Technology used in this project |
|---|---|
| Frontend | HTML, CSS, JavaScript, React bundle for interface components |
| Backend | Node.js 22 and Express |
| Database | PostgreSQL 16 |
| Search Engine | Elasticsearch 9.2.0 |
| Authentication | Firebase Google Authentication (OAuth 2.0) + JWT/server sessions |
| Document Storage | Local server storage and PostgreSQL metadata |
| AI/NLP | Local MiniLM embeddings and local semantic classification |
| Plagiarism Checking | Internal repository comparison, local paraphrase similarity, and public scholarly abstract lookup |
| Reporting and Charts | Chart.js and custom dashboard reports |
| Backup | Encrypted PostgreSQL backups with a second local backup copy |
| Deployment | Docker Compose with automatic restart policies |
| Hosting | Windows Server/Desktop or Ubuntu Server on the school LAN |
| CI | GitHub Actions for tests, Compose validation, and Docker build checks |

## Docker Services

- `app` — Node.js/Express web application on port `8000`
- `db` — PostgreSQL database
- `elasticsearch` — thesis search index on internal port `9200`
- `backup` — scheduled encrypted backup service

## Important Notes

- Elasticsearch is included in `docker-compose.yml` and uses the persistent
  `edata-elasticsearch` Docker volume.
- The local AI model runs without OpenAI billing or API credits.
- PostgreSQL/local scoring remains a resilience fallback if Elasticsearch is
  temporarily unavailable.
- Never commit `.env`, passwords, JWT secrets, Firebase private credentials, or
  backup encryption keys to GitHub.
