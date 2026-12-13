# School Deployment Checklist

## Server computer

- [ ] Windows 10/11 Pro or Ubuntu Server
- [ ] At least 8 GB RAM; 16 GB recommended when running Elasticsearch and local AI
- [ ] SSD storage and stable LAN connection
- [ ] Install Git and Docker Desktop/Docker Engine
- [ ] Reserve a fixed LAN IP for the server, for example `192.168.1.50`

## Prepare the project

## Exact command flow after downloading to the school desktop

Open PowerShell and run these commands in order:

```powershell
cd $env:USERPROFILE\Desktop
git clone -b DEVELOP https://github.com/junekennethmadera-byte/Thesis-sourcecode.git
cd .\Thesis-sourcecode
git branch --show-current
Copy-Item .env.example .env
notepad .env
```

Enter the school server's secure values in `.env`, save, and close Notepad.
Never upload `.env` to GitHub.

Continue with:

```powershell
docker compose up -d --build
docker compose ps
```

Wait until `db`, `elasticsearch`, and `backup` show healthy/running status.
Then index existing thesis records:

```powershell
docker compose exec app npm run reindex:search
```

Verify the services from the server computer:

```powershell
Invoke-RestMethod http://localhost:8000/api/health/ready
Invoke-RestMethod http://localhost:9200/mabini-theses/_count
```

From another computer on the same school router, open:

```text
http://SERVER-LAN-IP:8000
```

Example: `http://192.168.1.50:8000`

For later restarts, use:

```powershell
cd $env:USERPROFILE\Desktop\Thesis-sourcecode
docker compose up -d
docker compose ps
```

To receive later code updates from GitHub:

```powershell
cd $env:USERPROFILE\Desktop\Thesis-sourcecode
git pull origin DEVELOP
docker compose up -d --build
docker compose exec app npm run reindex:search
```

```powershell
git clone -b DEVELOP https://github.com/junekennethmadera-byte/Thesis-sourcecode.git
cd Thesis-sourcecode
Copy-Item .env.example .env
notepad .env
```

- [ ] Fill in secure database, JWT, Firebase, and backup values in `.env`
- [ ] Do not upload `.env` to GitHub
- [ ] Add the school hostname/domain to Firebase Authorized Domains

## Start the services

```powershell
docker compose up -d --build
docker compose ps
```

Expected services:

- [ ] `app` running
- [ ] `db` healthy
- [ ] `elasticsearch` healthy
- [ ] `backup` healthy

Index existing manuscripts after the first startup:

```powershell
docker compose exec app npm run reindex:search
```

## Network access

- [ ] Allow TCP port `8000` through the server firewall
- [ ] From other computers, open `http://SERVER-IP:8000`
- [ ] Keep PostgreSQL port `5432` and Elasticsearch port `9200` internal; do not expose them to students

## Role testing

- [ ] Admin login and user management
- [ ] Faculty login, review, and approval
- [ ] Student login and thesis submission
- [ ] Google sign-in for an authorized student account
- [ ] Repository search and Elasticsearch results
- [ ] AI classification and plagiarism analysis
- [ ] Logout and repeat login
- [ ] Encrypted backup and restore test

## Restart and maintenance

```powershell
docker compose ps
docker compose logs --tail=100 app
docker compose logs --tail=100 elasticsearch
```

The services use `restart: unless-stopped`. After a server restart, start Docker
and verify the containers; configuration and indexed data remain in Docker
volumes.
