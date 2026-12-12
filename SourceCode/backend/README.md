# Art Elit Ekler

Éclair pickup store for Yayalar and Kurtköy, with branch stock, order history, product questions and an admin panel.

## Demo login

| Local demo role | Email | Password |
| --- | --- | --- |
| Customer | customer@elitekler.test | EklerCustomer2026! |
| Admin | admin@elitekler.test | EklerAdmin2026! |

## Run on Windows

**Requirements** Node.js 24 LTS with npm, Java 21+ and PostgreSQL 18 tools. First setup may need internet.

**Junior Final** Double-click `Sunumu-Ac.cmd` in `SourceCode`. It installs missing frontend packages and opens [the store](http://127.0.0.1:5176).

**Extracted submission** From the folder containing `SourceCode`, run both lines in the first PowerShell terminal and leave it open.

```powershell
npm.cmd --prefix .\SourceCode\frontend install
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\SourceCode\database\start-local.ps1"
```

Run this in a second terminal from the same folder, then open [the store](http://127.0.0.1:5176).

```powershell
npm.cmd --prefix .\SourceCode\frontend run dev -- --port 5176 --strictPort
```

For custom install paths, pass `-JavaHome` or `-PostgresBin` to `start-local.ps1`.

## Code and data

- `frontend` uses React and Material UI. `backend` uses Java and Spring Boot to validate orders and enforce admin access. The demo signs in through the local Firebase emulator.
- PostgreSQL stores the menu, stock, orders and questions. Inspect `database/elitekler.dump` with `pg_restore -l <dump>` or restore it into an empty database with `pg_restore --no-owner --no-acl -d <database> <dump>`.
- Local ports are 5176 (frontend), 8082 (API), 9099 (Firebase emulator) and 55432 (PostgreSQL).

<details>
<summary>Live Firebase and PostgreSQL settings</summary>

Enable Firebase Email/Password and create user and admin accounts. Set `FIREBASE_PROJECT_ID`, `ELITEKLER_ADMIN_UID`, Google Application Default Credentials and `DB_URL`, `DB_USER`, `DB_PASSWORD` on the backend. Unset `FIREBASE_AUTH_EMULATOR_HOST`. Set `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY` before building and forward `/api` to Spring Boot.

</details>
