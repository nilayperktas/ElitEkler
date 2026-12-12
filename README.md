# Art Elit Ekler

A web application for ordering éclairs for pickup from Yayalar or Kurtköy. Customers see stock for their selected branch, place orders, review dated order history and ask product questions. The admin panel supports adding products, updating stock and answering questions.

## Run locally on Windows

You need Node.js 24 LTS with npm, Java 21+ and PostgreSQL 18 command-line tools. Open the folder containing `SourceCode` and run these commands in PowerShell.

```powershell
npm.cmd --prefix .\SourceCode\frontend install
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\SourceCode\database\start-presentation.ps1"
```

The app opens at [127.0.0.1:5176](http://127.0.0.1:5176/). Find the local demo account details in [Backend setup](SourceCode/backend/README.md#demo-login).

## Project files

- [Frontend](SourceCode/frontend) uses React, Material UI and Vite.
- [Backend](SourceCode/backend) uses Java, Spring Boot and the local Firebase Auth Emulator.
- [PostgreSQL backup](SourceCode/database/elitekler.dump) includes the database schema and sample data.
- [Project report](Elit-Ekler-Report.pdf) explains the architecture and shows screenshots of the main features.
