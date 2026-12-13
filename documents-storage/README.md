# Documents Storage

The application currently stores PDF bytes in PostgreSQL so it remains portable while the deployment target is undecided. Each manuscript and revision now also stores a SHA-256 checksum, exact file size, and storage-provider marker.

Implemented safeguards:
- PDF signature, MIME type, extension, and 25 MB size validation
- PDF required for new submissions
- Versioned revision metadata
- Checksum verification before a PDF download is served
- Unauthorized users cannot retrieve the document endpoint

When a hosting decision is made, the provider can be replaced with private object storage such as S3-compatible storage. The migration must copy existing bytes, verify every checksum, and only then change the provider marker and storage key.

Encrypted backups are operational through the Docker `backup` service. It runs every 24 hours while Docker is running and catches up on startup when overdue. Archives use AES-256-GCM and are authenticated and checked with PostgreSQL 16 `pg_restore --list` before publication. The service writes to host folders `backups/` and `backup-copy/`, verifies the copied archive checksum, and records status in `backups/latest.json` and `backups/history.jsonl`. All archives are retained by default. No paid API or storage service is provisioned.

See [backup operations and restore evidence](../docs/BACKUP_OPERATIONS.md). Native Node commands below require locally installed PostgreSQL 16 client tools. Docker commands in the runbook already include these tools.

Verify an archive without changing a database:

```bash
npm run backup:verify -- .\backups\edata-<timestamp>.dump.enc
```

Restore only into a dedicated empty/test database by setting `RESTORE_DATABASE_URL` and explicitly passing `--confirm-restore`:

```bash
npm run backup:restore -- .\backups\edata-<timestamp>.dump.enc --confirm-restore
```
