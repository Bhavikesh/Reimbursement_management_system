# ReimburseFlow: Smart Reimbursement Management System

[![Node.js](https://img.shields.io/badge/Node.js-v24+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18+-61DAFB?logo=react&logoColor=black)](https://reactjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-v16+-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

**ReimburseFlow** is a production-grade expense management platform designed to automate the manual reimbursement process. It features a high-performance approval engine, multi-level hierarchy support, and AI-driven risk scoring to ensure compliance and transparency.

---

## 🚀 Key Features

### 1. Advanced Approval Engine
- **Sequential Workflows**: Typical Manager -> Finance -> Director chains.
- **Conditional Routing**: Define rules based on amount thresholds (e.g., "Expenses > ₹10,000 need CFO sign-off").
- **Hybrid Workflows**: Combines structural hierarchical approvals with parallel rule-based evaluations.
- **Admin Override**: High-level authorities can "Force Approve" expenses in emergency/priority scenarios, bypassing lower tiers.

### 2. Intelligent Risk Prediction
- **Risk Scoring Algorithm**: Automatically flags expenses based on:
    - Unusual categories (e.g., "Entertainment" or "Miscellaneous").
    - High-value anomalies (weighted thresholds).
    - Submission time (flagging submissions at 2 AM or on holidays).
    - **Duplicate Detection**: Identifies potential fraud by matching similar receipts submitted within 7 days.

### 3. Role-Based Access Control (RBAC)
- **Employee**: Submit claims with OCR/Receipt upload support, view history, and real-time status tracking.
- **Manager**: Team expense overview, approve/reject with comments, and audit trail visibility.
- **Admin**: Full organization control, user/manager mapping, global approval rules configuration, and "Force Action" capabilities.

### 4. Financial Tools
- **Auto-Currency Conversion**: Integrated with country-based APIs to set default currencies and convert receipt amounts into the base company currency using real-time rates.
- **Digital Audit Trail**: Every action (submission, approval, override) is logged with timestamps and actor details.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, Vite, CSS (Glassmorphism), `react-router-dom`, `axios` |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL |
| **Security** | JWT (JSON Web Tokens), `bcryptjs` for password hashing |
| **Integrations** | `multer` (File Uploads), native `fetch` for Currency APIs |

---

## 🔧 Installation & Setup

### Prerequisites
- Node.js (v24 or higher recommended)
- PostgreSQL (v16 or higher)

### 1. Clone the repository
```bash
git clone <repo-url>
cd Odoo
```

### 2. Database Configuration
1. Create a database named `reimbursement`.
2. Configure your Environment Variables in `server/.env`:
   ```env
   PORT=5001
   DB_USER=postgres
   DB_PASSWORD=your_password
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=reimbursement
   JWT_SECRET=supersecretkey
   ```
3. Run migrations:
   ```bash
   npm run migrate
   ```

### 3. Install Dependencies
```bash
# Install root, server, and client dependencies
npm install
cd server && npm install
cd ../client && npm install
```

### 4. Running the Application
From the root directory, you can run both the server and client concurrently:
```bash
npm run dev
```

- **Frontend**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5001](http://localhost:5001)

---

## 🏛️ System Architecture

### Approval Hierarchy
> [!IMPORTANT]
> The system follows a **Bottom-Up -> Rule-Based** flow.
> 1. Direct Manager Review (if enabled).
> 2. Sequential/Conditional Rule Evaluation.
> 3. Final Approval/Rejection.
> 4. *Exception:* Admin users can use the `Force Action` API to skip the entire queue.

### Database Schema
- **`users`**: RBAC, Manager relationship, Company mapping.
- **`expenses`**: Core data, amounts, base currency conversion, status.
- **`approval_rules`**: Blueprint for how decisions are routed.
- **`approval_requests`**: The live instance of a routing workflow.
- **`audit_logs`**: Permanent record for compliance.

---

## 📜 License
Privately developed for Reimbursement Management needs.

---

*Made with ❤️ for smart organizations.*
