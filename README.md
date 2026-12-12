# Art Elit Ekler

A web application for ordering eclairs for pickup from Yayalar or Kurtköy. Customers see stock for their selected branch, place orders, review dated order history and ask product questions. The admin panel supports adding products, updating stock and answering questions.

## Run locally on Windows

1. Download and extract the full `Elit-Ekler-Project.zip` archive.
2. Install Node.js 24 LTS with npm, Java 21+ and PostgreSQL 18 command-line tools. Set `JAVA_HOME` if the JDK is installed outside the VS Code JDK folder.
3. Open the extracted folder containing `README.md` and double-click `Sunumu-Ac.cmd`. It installs missing frontend packages and opens the site. The first run may need internet access for npm and Maven dependencies.

If the browser tab does not open automatically, open [127.0.0.1:5176](http://127.0.0.1:5176/). The local demo accounts are listed in [Backend setup](SourceCode/backend/README.md#demo-login).


## Project files

- [Frontend](SourceCode/frontend) uses React, Material UI and Vite.
- [Backend](SourceCode/backend) uses Java, Spring Boot and the local Firebase Auth Emulator.
- [PostgreSQL backup](SourceCode/database/elitekler.dump) includes the database schema and sample data.
- [Project report](Elit-Ekler-Report.pdf) explains the architecture and shows screenshots of the main features.
