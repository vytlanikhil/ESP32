# 🎓 Blockchain-Based Academic Certificate Verification System
### With Autonomous ESP32-CAM Hardware Verification Station

[![Solidity](https://img.shields.io/badge/Solidity-0.8.28-black?logo=solidity)](https://soliditylang.org/)
[![Hardhat](https://img.shields.io/badge/Hardhat-Ethereum-yellow)](https://hardhat.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.x-green?logo=springboot)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-18-blue?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-purple?logo=vite)](https://vitejs.dev/)
[![ESP32-CAM](https://img.shields.io/badge/Hardware-ESP32--CAM-red?logo=espressif)](https://www.espressif.com/)
[![MySQL](https://img.shields.io/badge/Database-MySQL_8.0-blue?logo=mysql)](https://www.mysql.com/)

---

## 📌 Project Overview

The **Blockchain-Based Academic Certificate Verification System** is a full-stack, enterprise-grade solution that eliminates diploma fraud and certificate forgery. It combines:
1. **Ethereum Smart Contracts (Hardhat)** for immutable, tamper-proof record storage.
2. **SHA-256 Cryptographic Hashing** for document tamper detection.
3. **Decentralized Storage (IPFS)** for verifiable PDF certificate distribution.
4. **Spring Boot Backend & MySQL** for role-based access control, logging, and metadata persistence.
5. **React + Vite Frontend** with dedicated portals for Universities, Students, and Employers.
6. **Physical ESP32-CAM Hardware Station** providing hands-free, autonomous QR code recognition and real-time verification against the blockchain.

---

## 🏗️ System Architecture & Workflow

```mermaid
flowchart TD
    subgraph Issue ["1. Certificate Issuance (University)"]
        A["University Admin"] -->|"Uploads PDF"| B["Spring Boot Backend"]
        B -->|"Computes SHA-256 Hash"| C["Hash Generator"]
        B -->|"Uploads PDF"| D["IPFS / Pinata"]
        B -->|"Records Hash & CID"| E["Solidity Smart Contract (Ethereum)"]
        B -->|"Saves Metadata"| F[("MySQL Database")]
    end

    subgraph Access ["2. Student Access"]
        G["Student Mobile Portal"] -->|"Views Certificate & QR Code"| H["QR: IPFS CID + Metadata"]
    end

    subgraph Verification ["3. Real-Time Verification (Employer)"]
        I["ESP32-CAM Hardware / Laptop Cam"] -->|"Captures QR Frame"| J["Multi-Pass jsQR Engine"]
        J -->|"Sends CID"| K["/api/verification/verify-by-qr"]
        K -->|"Compares Hash & CID"| E
        K -->|"Validates Record"| F
        K -->|"Returns Real-Time Status"| L["Employer Dashboard<br/>✅ VERIFIED / ❌ TAMPERED"]
    end

    F -.-> G
    H -.-> I
```

---

## 📂 Project Structure

```text
BLOCKCHAIN-PROJECT/
│
├── blockchain/                               # Ethereum Blockchain & Smart Contracts
│   ├── contracts/
│   │   └── CertificateVerification.sol       # Core Solidity verification contract
│   ├── scripts/
│   │   └── deploy.ts                         # Hardhat contract deployment script
│   ├── hardhat.config.ts                     # Hardhat node configuration
│   └── package.json                          # Blockchain dependencies
│
├── certificate-verification-backend/         # Spring Boot REST API
│   └── certificate-verification-backend/
│       ├── src/main/java/com/certificate/
│       │   ├── config/                       # Security & WebConfig (JWT, CORS, permitAll)
│       │   ├── controller/                   # REST Endpoints (Auth, Certs, Verification)
│       │   ├── entity/                       # JPA Entities (User, Certificate, VerificationLog)
│       │   └── service/                      # Business Logic & Hash Verification
│       ├── src/main/resources/
│       │   └── application.properties        # DB connections, JWT secrets, port configs
│       └── pom.xml                           # Maven dependencies
│
├── certificate-verification-frontend/        # React + Vite Frontend
│   ├── public/                               # Static assets & circuit diagram
│   ├── src/
│   │   ├── components/                       # Reusable UI components & QR generators
│   │   ├── pages/
│   │   │   ├── AdminCertificates/            # Certificate issuance & upload portal
│   │   │   ├── EmployerVerify/               # Side-by-side continuous QR scanner station
│   │   │   ├── StudentCertificates/          # Mobile-friendly student certificate view
│   │   │   └── ...                           # Auth & Dashboard views
│   │   ├── App.jsx                           # Route definitions
│   │   └── main.jsx                          # Root React entry
│   └── vite.config.js                        # HTTPS config & ESP32 streaming proxy
│
├── ESP32_CAM_Verification/                   # Embedded Hardware Firmware
│   └── ESP32_CAM_Verification.ino            # AI-Thinker ESP32-CAM C++ firmware:
│                                             # • CAMERA_GRAB_WHEN_EMPTY zero-overflow driver
│                                             # • Cool-running 10 MHz XCLK clock
│                                             # • mDNS responder (http://esp32cam.local)
│                                             # • Safe PWM dimmed flash LED
│                                             # • Wi-Fi auto-connect & Captive Portal
│
├── start-services.bat                        # One-click multi-service launcher
├── stop-services.bat                         # Graceful shutdown script
├── arduino-cli.yaml                          # Arduino CLI board manager configuration
└── README.md                                 # Complete documentation
```

---

## 🔌 Hardware Setup (ESP32-CAM)

The verification station uses an **AI-Thinker ESP32-CAM** wired to an **FTDI FT232RL (YP-05)** USB programmer:

### Wiring Table

| FTDI FT232RL Pin | ESP32-CAM Pin | Purpose |
|---|---|---|
| **VCC (5V)** | **5V** | 5V Power Supply |
| **GND** | **GND** | Common Ground |
| **TXD** | **U0R (GPIO 3)** | Serial Receive |
| **RXD** | **U0T (GPIO 1)** | Serial Transmit |
| **—** | **IO0 ➔ GND** | **Flashing Jumper** *(Connect to flash, Disconnect to run)* |

> [!IMPORTANT]
> - Ensure the yellow jumper on the FTDI adapter is set to **5V**.
> - **Flashing mode**: Connect `IO0 ➔ GND` and press `RST` once.
> - **Normal running mode**: Disconnect `IO0 ➔ GND` and press `RST` once.

---

## ⚙️ Prerequisites

Ensure the following tools are installed on your machine:
- **Node.js** (v18.x or v20.x) & `npm`
- **Java Development Kit (JDK 17)**
- **Apache Maven 3.8+** (or use the included `mvnw.cmd` / `mvnw`)
- **MySQL Server 8.0+**
- **Git**
- **Arduino IDE** or **Arduino CLI** with the `esp32:esp32` core installed.

---

## 🚀 Step-by-Step Installation & Setup

### Step 1: Clone the Repository
```bash
git clone https://github.com/vytlanikhil/ESP32.git
cd ESP32
```

---

### Step 2: Configure MySQL Database
1. Start your local MySQL service.
2. Open MySQL CLI or Workbench and create the database:
   ```sql
   CREATE DATABASE certificate_verification;
   ```
3. Open `certificate-verification-backend/certificate-verification-backend/src/main/resources/application.properties` and verify your credentials:
   ```properties
   spring.datasource.url=jdbc:mysql://localhost:3306/certificate_verification?createDatabaseIfNotExist=true
   spring.datasource.username=root
   spring.datasource.password=your_mysql_password
   spring.jpa.hibernate.ddl-auto=update
   ```

---

### Step 3: Start Blockchain & Deploy Smart Contract
Open a terminal in the root folder:
```bash
cd blockchain
npm install
```

Start the local Hardhat Ethereum node:
```bash
npx hardhat node
```
*(Leave this terminal running. It creates 20 local Ethereum accounts with 10,000 ETH each).*

Open a second terminal to deploy the contract:
```bash
cd blockchain
npx hardhat run scripts/deploy.ts --network localhost
```
Note the deployed contract address (typically `0x5FbDB2315678afecb367f032d93F642f64180aa3`).

---

### Step 4: Start the Spring Boot Backend
Open a third terminal:
```bash
cd certificate-verification-backend/certificate-verification-backend
./mvnw spring-boot:run
```
*(On Windows: `mvnw.cmd spring-boot:run`)*

The backend will start on: **`http://localhost:8081`**

---

### Step 5: Start the React Frontend
Open a fourth terminal:
```bash
cd certificate-verification-frontend
npm install
npm run dev
```

The frontend will launch with HTTPS on: **`https://localhost:5173`**

---

### Step 6: Flash the ESP32-CAM Firmware
1. Open `ESP32_CAM_Verification/ESP32_CAM_Verification.ino` in Arduino IDE (or use `arduino-cli`).
2. Verify Wi-Fi settings in the sketch:
   * By default, it connects to hotspot SSID `TEST` (password `12345678`) or falls back to local Wi-Fi.
3. Connect the **IO0 ➔ GND** wire on the ESP32-CAM.
4. Plug the FTDI USB cable into your laptop.
5. Press the **RST** button on the back of the ESP32-CAM once to enter bootloader mode.
6. Select Board **"AI Thinker ESP32-CAM"** and your COM Port, then click **Upload**.
7. Once upload completes (`100% verified`), **disconnect the IO0 ➔ GND wire** and press **RST** once.
8. The ESP32 will connect to Wi-Fi and broadcast at: **`http://esp32cam.local`** (port 80/81).

---

### ⚡ Shortcut: One-Click Startup (Windows)
You can simply double-click:
```bat
start-services.bat
```
*(or `startservices.bat`)*

This hardened batch script automatically handles setup and startup:
1. **Auto-detects directory nesting**: Seamlessly works whether executed from root or inside an extracted `ESP32-main` ZIP folder.
2. **Auto-installs missing dependencies**: Verifies local binaries (`hardhat.cmd` and `vite.cmd`) and runs `npm install` only when needed. The backend uses the Maven Wrapper (`mvnw.cmd`) which automatically fetches all Spring Boot & Web3j dependencies.
3. **Resilient MySQL check & auto-creation**: Detects port 3306 or boots the MySQL Windows service; database schema is automatically created if absent (`createDatabaseIfNotExist=true`), with customizable password override (`DB_PASSWORD`).
4. **Zero race condition blockchain startup**: Continuously probes port 8545 with a health-check loop until Hardhat is active before triggering contract deployment.
5. **Java JDK 17+ auto-detection**: Scans standard vendor locations (`Java`, `Adoptium`, `Microsoft`, `Corretto`, `Zulu`) and configures `JAVA_HOME` automatically.
6. **Launches all services**: Starts Hardhat, deploys the smart contract, boots Spring Boot on port 8081, launches Vite HTTPS on port 5173, and prints your network URLs!

To stop all services cleanly, double-click **`stop-services.bat`** *(or `stopservices.bat`)*.

---

## 🧪 End-to-End Verification Walkthrough

### 1. Issue a Certificate (University Admin)
1. Navigate to `https://localhost:5173/admin-login` and sign in.
2. Go to **Issue Certificate**:
   * Enter Student Name, Student ID, Course, and upload the official Certificate PDF.
3. Click **Issue Certificate**:
   * The backend hashes the PDF using **SHA-256**.
   * The PDF is stored on **IPFS**, returning an IPFS CID.
   * The hash and CID are committed to the **Ethereum blockchain**.
   * A unique **QR Code** is generated embedding the certificate verification link.

---

### 2. View Certificate (Student)
1. Open the student portal from your phone: `https://<Your_Laptop_IP>:5173/student-certificates`.
2. View your issued academic certificate and its on-screen **QR Code**.

---

### 3. Verify Certificate (Employer Station)
1. On your laptop, open `https://localhost:5173/employer-verify`.
2. Notice the side-by-side verification layout:
   * **Left Side**: Live ESP32-CAM video stream (or Laptop WebCam).
   * **Right Side**: Real-time Verification Card.
3. Hold the student's QR code in front of the ESP32-CAM (keep it ~25–35 cm away, centered in the targeting box).
4. **Instant Result**:
   * The multi-pass AI engine grabs the video frame in 0ms.
   * Extracts the CID and queries the local blockchain & database completely offline.
   * The green **`VERIFIED`** badge illuminates right beside the camera stream, displaying Student Name, Student ID, Certificate ID, IPFS CID, and Cryptographic Hash.
5. **Continuous Hands-Free Scanning**: Hold up a different certificate QR code — it will automatically detect and verify the next certificate without clicking any buttons!

---

## 🎯 Verification States Explained

| Badge | Status | Explanation |
|---|---|---|
| 🟢 | **VERIFIED** | The certificate hash matches the trusted Ethereum smart contract record exactly. 100% authentic. |
| 🟠 | **NOT VERIFIED / TAMPERED** | The document content was altered (even by 1 character). SHA-256 hash mismatch. |
| 🔴 | **CERTIFICATE NOT FOUND** | No matching certificate or CID exists on the blockchain registry. |

---

## 💡 Troubleshooting & Pro Tips

- **Camera Lens Focus**: The OV2640 camera has a manual focus ring. If QR codes appear blurry up-close, hold the phone **25–35 cm** away, or gently twist the circular lens ring counter-clockwise by 1/4 turn into macro mode.
- **Phone Screen Glare**: When presenting QR codes from a smartphone screen, set phone brightness to **~50%** to avoid blinding the camera with backlight glare.
- **Offline / Campus Hotspot Demonstration**:
  * You can demonstrate this entire system without an active internet connection!
  * Connect your laptop, mobile phone, and ESP32-CAM to a mobile hotspot with **Mobile Data turned OFF**.
  * All verification runs against the local blockchain node and MySQL database with zero cloud dependencies.

---

## 📜 License
This project is licensed under the MIT License - see the [LICENSE.txt](LICENSE.txt) file for details.
