# Art Elit Ekler | E-Commerce Web Application

A full-stack academic e-commerce prototype inspired by a real bakery business. The application models product browsing, branch-based inventory and pickup orders for the Yayalar and Kurtköy branches.

**Status:** Local academic demo. Not a live commerce platform; no real payments or courier integration.  
**Stack:** React, JavaScript, Material UI, Vite, Java, Spring Boot, PostgreSQL, Firebase Authentication Emulator

## Features

| Customer experience | Administration |
|---|---|
| Product catalog and branch selection | Product creation and management |
| Branch-specific stock availability | Branch inventory updates |
| Shopping cart and simulated pickup orders | Order and product-question management |
| Order history and product questions | Responding to customer questions |

## Architecture

```mermaid
flowchart LR
    A[Customer / Admin] --> B[React + Material UI]
    B -->|REST requests| C[Spring Boot]
    C --> D[(PostgreSQL)]
    B --> E[Firebase Auth Emulator]
```

- **Frontend:** React and Material UI, with Vite for local development.
- **Backend:** Java and Spring Boot REST API.
- **Database:** PostgreSQL relational schema for application data, including sample products and branch stock.
- **Authentication:** Firebase Authentication Emulator for local demonstration.

## Run locally on Windows

1. Download and extract `Elit-Ekler-Project.zip`.
2. Install Node.js 24 LTS with npm, Java 21+, and PostgreSQL 18 command-line tools. Set `JAVA_HOME` if needed.
3. Open the extracted project folder and run `Sunumu-Ac.cmd`. The script sets up missing frontend packages and launches the demonstration. The first run may require internet access for npm and Maven dependencies.
4. If the tab does not open automatically, visit [http://127.0.0.1:5176/](http://127.0.0.1:5176/).

For additional local setup details, see the [backend documentation](SourceCode/backend/README.md). Demo accounts and database records are for local testing only; production credentials or customer data must not be committed.

## Repository structure

| Path | Description |
|---|---|
| [SourceCode/frontend](SourceCode/frontend) | React frontend |
| [SourceCode/backend](SourceCode/backend) | Spring Boot backend |
| `SourceCode/database/` | PostgreSQL schema and sample database backup |
| `Elit-Ekler-Project.zip` | Packaged local demonstration |
| `Sunumu-Ac.cmd` | Windows launch script |
| `Elit-Ekler-Report.pdf` | Academic report with architecture and interface illustrations |

## Future development

- Adapt the prototype for a public business website.
- Add links to external ordering platforms such as Trendyol Yemek and Yemeksepeti, subject to the business's listings.
- Review production authentication, data privacy, deployment, and security before launch.

These are planned improvements, not implemented production features.
