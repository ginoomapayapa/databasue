# LIBRA Setup Guide: Docker & PostgreSQL

This guide walks through setting up **Docker**, **PostgreSQL**, the **FastAPI backend**, and the **Next.js frontend** for **LIBRA (Library Indexing and Book Resource Access)** on **Computer 1 (Central Docker Host)**, plus connecting **Computers 2 & 3** over your Local Area Network (LAN).

---

## 1. Is the Backend Already Integrated with the Website?

**Yes — at the code level, everything is already wired together:**
- The Next.js frontend ([Website/next.config.ts](Website/next.config.ts)) proxies all `/api/v1/*` requests directly to the FastAPI backend container (`http://backend:8000`) inside Docker's internal network (`libra_internal`).
- The FastAPI backend ([Backend/app/main.py](Backend/app/main.py)) connects to PostgreSQL automatically, applies [Database/init/01_schema.sql](Database/init/01_schema.sql) idempotently, creates the initial admin account from `.env`, and loads the `ItemType` (107 rows) and `ItemCollection` (429 rows) lookup tables from [Dataset Sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx](Dataset%20Sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx).

**What you STILL need to do (one-time setup on your host PC):**
1. **Install and start Docker Desktop** (you do *not* need to install PostgreSQL, Python, or Node.js separately on the host).
2. **Create your `.env` file** from `.env.example` so you know and control your PostgreSQL and Admin login credentials.
3. **Run `docker compose up -d --build`** to build and start the containers.
4. **Open TCP port `3000` in Windows Firewall** (only if other physical computers on your LAN will access the website).
5. **Upload the Seattle Library CSV** through `/admin/imports` (the database starts with the schema and code lookup tables ready, but `0` inventory rows until you import a CSV).

---

## 2. Prerequisites on Computer 1 (Central Docker Host)

1. **Install Docker Desktop for Windows** (with WSL 2 enabled):
   - Download from [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/).
   - During installation, keep **Use WSL 2 instead of Hyper-V** checked.
   - Restart your laptop if prompted, then open **Docker Desktop** and wait until the bottom-left status indicator shows **Engine running**.
2. **Verify Free Disk Space:**
   - If you plan to load the full ~11 GB cleaned Seattle Library CSV dataset (`library-collection-inventory-cleaned.csv`) + PostgreSQL table + WAL + Phase 5 indexes, ensure at least **50–65 GB of free SSD/NVMe space** on the drive hosting Docker Desktop's WSL 2 virtual disk.
3. **Verify Docker in PowerShell:**
   ```powershell
   docker --version
   docker compose version
   ```

---

## 3. Configure Environment Variables (`.env`)

1. Open PowerShell in the project root folder:
   ```powershell
   cd "C:\Users\Mj\orca\workspaces\databasue\main-2"
   ```
   *(If you pulled onto another machine, make sure you are on the branch containing `docker-compose.yml`, e.g., `git checkout main-2` or merge `main-2` into `main`.)*

2. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```

3. Open `.env` in an editor and set your values:
   ```env
   POSTGRES_DB=libra
   POSTGRES_USER=libra
   POSTGRES_PASSWORD=choose_a_strong_db_password

   DATABASE_URL=postgresql://libra:choose_a_strong_db_password@postgres:5432/libra

   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=choose_your_admin_password
   ADMIN_PASSWORD_HASH=

   JWT_SECRET=replace-with-a-long-random-secret-string
   CORS_ORIGINS=http://localhost:3000

   PGADMIN_DEFAULT_EMAIL=admin@libra.local
   PGADMIN_DEFAULT_PASSWORD=choose_pgadmin_password
   ```
   > **Note:** `POSTGRES_PASSWORD` inside `DATABASE_URL` must match `POSTGRES_PASSWORD` above it. If you ever change `POSTGRES_PASSWORD` *after* the database volume has already been initialized, either update the password inside Postgres or recreate the `libra_pgdata` volume (Section 8).

---

## 4. Build and Start the Docker + PostgreSQL Stack

### 4.1 Core Stack (PostgreSQL + FastAPI Backend + Next.js Frontend)
```powershell
docker compose up -d --build
```
- The first build downloads `postgres:16-alpine`, `python:3.12-slim`, and `node:20-alpine`, installs Python and Node packages inside the containers, and starts the services in dependency order (`postgres` -> `backend` -> `frontend`).
- Check that all containers are **running** and **healthy**:
  ```powershell
  docker compose ps
  ```
  Expected services:
  - `libra-postgres` (`healthy`)
  - `libra-backend` (`healthy`)
  - `libra-frontend` (`Up`)

### 4.2 Optional: Include pgAdmin (Recommended for DBMS Demo & Monitoring)
```powershell
docker compose --profile admin up -d
```
- Access pgAdmin locally on Computer 1 only at: `http://127.0.0.1:5050`
- Sign in with `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` from `.env`.
- To register the PostgreSQL server inside pgAdmin:
  - **Host name / address:** `postgres` *(the internal Docker service name, NOT `localhost`)*
  - **Port:** `5432`
  - **Maintenance database:** `libra`
  - **Username / Password:** `POSTGRES_USER` / `POSTGRES_PASSWORD` from `.env`

### 4.3 Optional: Enable PgBouncer (Phase 4 Connection Pooling Experiment)
Do **not** enable this during Phase 1 Baseline testing. When you reach Phase 4:
1. Update `DATABASE_URL` in `.env` to point at `pgbouncer:6432`:
   ```env
   DATABASE_URL=postgresql://libra:choose_a_strong_db_password@pgbouncer:6432/libra
   ```
2. Start with the `pooling` profile:
   ```powershell
   docker compose --profile pooling up -d
   ```

---

## 5. Verify PostgreSQL Schema and Seeded Data

Confirm PostgreSQL initialized the Phase 1 baseline tables and loaded the Excel lookup codes:

```powershell
docker exec -it libra-postgres psql -U libra -d libra -c "\dt"
```
You should see:
- `admin_users`
- `import_batches`
- `import_rejected_records`
- `inventory_staging`
- `item_collection_codes`
- `item_type_codes`
- `library_inventory`

Verify the lookup tables and admin user were seeded:
```powershell
docker exec -it libra-postgres psql -U libra -d libra -c "SELECT (SELECT COUNT(*) FROM item_type_codes) AS item_types, (SELECT COUNT(*) FROM item_collection_codes) AS item_collections, (SELECT COUNT(*) FROM admin_users) AS admins;"
```
Expected counts: `item_types = 107`, `item_collections = 429`, `admins = 1`.

Verify the backend health endpoint:
```powershell
Invoke-RestMethod http://localhost:3000/api/v1/health
```
Expected output: `status : ok`, `database : connected`.

---

## 6. Connect Additional Physical Computers Over LAN

1. **Find Computer 1's LAN IPv4 Address:**
   ```powershell
   ipconfig
   ```
   Look for the Wi-Fi or Ethernet `IPv4 Address` (for example, `192.168.1.100`).

2. **Allow Port `3000` in Windows Defender Firewall (Run PowerShell as Administrator):**
   ```powershell
   New-NetFirewallRule -DisplayName "LIBRA OPAC HTTP (Port 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
   - Port `5432` (PostgreSQL) and `5050` (pgAdmin) are bound to `127.0.0.1` in `docker-compose.yml`, so ordinary LAN clients **cannot** connect directly to the database.

3. **Open LIBRA on Computer 2 and Computer 3:**
   - Open a browser and navigate to `http://<COMPUTER_1_LAN_IP>:3000` (e.g., `http://192.168.1.100:3000`).
   - Because Next.js proxies `/api/v1/*` server-side inside Docker, all search, filter, sort, pagination, and admin requests work through port `3000` alone.

---

## 7. Inspect & Import the Seattle Library CSV

1. *(Recommended Phase 1 Check before uploading a ~5 GB CSV)* Run the constant-memory inspection script on your local CSV file:
   ```powershell
   python Database\scripts\inspect_csv.py "C:\path\to\Library_Collection_Inventory.csv"
   ```
2. Open `http://localhost:3000/admin/login` and sign in with your `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env`.
3. Go to **CSV Upload & Import**, select your `.csv` file, stream-upload it to staging, verify the header preview, choose **APPEND** or **REPLACE**, and click **Start PostgreSQL Import**.

---

## 8. Common Operations & Troubleshooting

| Task | Command |
| :--- | :--- |
| View live logs (all services) | `docker compose logs -f` |
| View backend or postgres logs only | `docker compose logs -f backend postgres` |
| Stop containers (keep all DB data) | `docker compose down` |
| Start existing containers again | `docker compose up -d` |
| Monitor live container CPU & RAM | `docker stats` |
| Back up PostgreSQL database to `./data/backups` | `docker exec libra-postgres pg_dump -U libra -Fc libra -f /backups/libra_backup.dump` |
| **Reset database completely (DELETES ALL DATA)** | `docker compose down -v` followed by `docker compose up -d --build` |

### Troubleshooting Tips
- **Backend shows `"Backend Connection Required"`:** Run `docker compose ps` and `docker compose logs backend postgres`. Usually either `postgres` is still starting or `DATABASE_URL` in `.env` does not match `POSTGRES_PASSWORD`.
- **Login fails on `/admin/login`:** Remember `admin_users` is only auto-seeded when the table is **empty**. If you changed `ADMIN_PASSWORD` in `.env` *after* the first startup, either reset with `docker compose down -v` (if no dataset is loaded yet) or update the user row in `admin_users`.
- **Slow disk I/O on Windows:** Keep Docker Desktop's default WSL 2 volume storage enabled (`libra_pgdata` and `libra_csv_staging` are already configured as named Docker volumes in `docker-compose.yml` for optimal WSL 2 I/O performance).
