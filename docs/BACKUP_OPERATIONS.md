# Encrypted backup operations

The Compose `backup` service is independent of the app. It uses PostgreSQL 16
client tools and AES-256-GCM. The current backup key was generated with a
cryptographic random generator and stored in the ignored `.env`. It is never
printed or included in the image or backup metadata.

## Files and schedule

- `backups/` holds primary encrypted archives, SHA-256 metadata, `latest.json`,
  `history.jsonl`, and the latest `restore-drill.json` evidence.
- `backup-copy/` holds a second encrypted copy and checksum metadata. It is
  verified against the primary archive before a run is marked successful.
- Default interval is 24 hours since the last successful backup. The service
  runs an overdue backup on startup and checks once per minute while running.
  On failure it logs the failure and retries after 15 minutes.
- Docker must be running and the computer awake for the schedule to execute.
  Stopping the computer pauses it. `restart: unless-stopped` resumes the service
  with Docker unless it was deliberately stopped.
- Retention currently keeps every successful archive. No automatic deletion is
  enabled. Monitor available disk space and agree on a school retention period
  before enabling cleanup. Docker service logs are capped at three 5 MB files.
- Both folders are currently on the same computer, as requested. They do not
  protect against failure or loss of that computer/drive. A future off-device
  copy can use an existing external drive or school network storage.

The dump covers database tables, manuscript PDF bytes, revisions, accounts,
workflow data, and search indexes. PostgreSQL cluster roles, `.env`, AI model
files and application source are outside the database dump. Reinstallation
needs the source/configuration and the original encryption key. Keep a secure
independent copy of the key before relying on these archives for disaster recovery.
Do not replace a valid key while old archives still need to be restored.

## Commands

Start or rebuild the backup service using the configured private `.env`.

```powershell
docker compose up -d --build backup
docker compose ps
docker compose logs --tail 20 backup
```

Create a manual backup or verify the latest encrypted archive.

```powershell
docker compose exec backup node backend/backup.js
docker compose exec backup node backend/backup-verify.js
```

Run a restore drill during an idle period so live records remain stable during
the comparison. The drill creates a uniquely named test database, restores the
archive, compares counts and content fingerprints of all public tables, and drops
only the temporary database it created. It never restores into the live database.

```powershell
docker compose exec backup node backend/backup-drill.js
```

For a manual restore, create an empty target database with a different name,
set `RESTORE_DATABASE_URL` privately, and pass an explicit archive path and
`--confirm-restore` to `backend/restore.js`. The script rejects the live database
name and nonempty target databases. It authenticates the encrypted archive before
restoring and uses a single PostgreSQL transaction with exit-on-error. Target
objects are owned by the restore user. Cluster roles and original grants must be
reviewed separately when restoring to a new school server.

## Verified restore evidence

On December 12, 2026 at 6:25 PM Asia/Manila, the actual Docker restore drill passed.
All 13 public tables matched in row counts and content fingerprints, including
2 manuscripts and 2 search-index records. The live database fingerprints matched
before and after the drill. The second encrypted copy had a matching SHA-256.
The temporary database was removed after the drill.

The machine-readable record is `backups/restore-drill.json`. Its archive filename
is `edata-2026-12-12T10-25-13-953Z-2b5b174b.dump.enc`. Encryption tests also confirm
wrong-key and tampered-archive rejection before plaintext reaches PostgreSQL.
These checks establish the local backup flow. Actual school-server recovery and
off-device storage still need validation at deployment.

PostgreSQL references are [pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html)
and [pg_restore](https://www.postgresql.org/docs/16/app-pgrestore.html).
