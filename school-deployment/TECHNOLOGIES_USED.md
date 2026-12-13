# Technologies Used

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
