# CashFlow360

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) cash flow management application built for small businesses that currently track income, expenses, and pending receivables/payables in scattered spreadsheets.

## Problem Statement & Features

Small businesses often struggle to separate **actual cash on hand** from **pending invoices/bills**, suffer from spreadsheet formula drift, and lack quick month-over-month visibility. CashFlow360 solves this with:

- **Multi-tenant Business Authentication**: Register and sign in using bcrypt-hashed passwords and HS256 JWT tokens; every query is scoped strictly to the authenticated user's `businessId`.
- **Real-Time Cash Flow Dashboard**:
  - Live **Cash Balance** (completed income minus completed expenses up to today in IST).
  - **Monthly Income**, **Monthly Expenses**, and **Net Cash Flow** cards in INR (`₹`).
  - Separate **Pending Receivables (Income)** and **Pending Payables (Expenses)** visibility.
  - Interactive **12-Month Cash Flow Bar Chart** (Recharts).
- **Full Transaction Management**:
  - Create, edit, and delete income/expense transactions with category, amount, date, payment status (`completed` / `pending`), and optional description.
  - Integer-paise storage (`amountPaise`) to eliminate floating-point rounding drift.
  - Search by category or description, filter by type (`income` / `expense`) and payment status (`completed` / `pending`), and paginate results.
- **Validation & Error Handling**:
  - Client- and server-side validation for credentials, password complexity, amounts, dates, descriptions, and MongoDB ObjectIds.
  - Centralized Express error middleware mapping malformed JSON, validation/cast errors, duplicate emails (`409`), auth errors (`401`), and missing records (`404`) to consistent JSON responses.

## Technologies Used & Application Architecture

### Tech Stack
- **Frontend**: React 18, Vite 6, Tailwind CSS v4, Axios, Recharts, Nginx (production container)
- **Backend**: Node.js 22, Express 4, Mongoose 8, JSON Web Tokens (`jsonwebtoken`), `bcrypt`
- **Database**: MongoDB 7
- **Containerization & Orchestration**: Docker, Docker Compose, Kubernetes (`kind`), ArgoCD (GitOps)

### Project Structure
```text
cashflow360/
├── docker-compose.yml          # MongoDB, Express API, and Nginx/React client services
├── docs/screenshots/           # Application UI screenshots for README
├── k8s/
│   ├── namespace.yaml          # cashflow360 namespace
│   ├── mongodb.yaml            # Headless Service, 5Gi PVC, and MongoDB 7 StatefulSet
│   ├── server-config.yaml      # ConfigMap & Secret for API env vars
│   ├── server.yaml             # 2-replica Express API Deployment & ClusterIP Service
│   └── client.yaml             # 2-replica React/Nginx Deployment & ClusterIP Service
├── ArgoCD/
│   ├── projects/
│   │   └── cashflow360.yaml    # AppProject (cashflow360-project) scoping repo & namespace
│   └── applications/
│       └── cashflow360-app.yaml # ArgoCD Application syncing k8s/ from GitHub (auto prune/selfHeal)
├── client/
│   ├── Dockerfile              # Multi-stage Vite build -> Nginx Alpine
│   ├── nginx.conf              # SPA routing + /api/ reverse proxy with Docker DNS resolver
│   └── src/
│       ├── api.js              # Axios instance with JWT interceptor & error helper
│       ├── Login.jsx           # Sign-in / registration view
│       ├── Dashboard.jsx       # Summary cards, chart, add/edit form, search/filter table
│       └── main.jsx            # App shell & auth state
└── server/
    ├── Dockerfile
    ├── .env.example            # Environment variable template
    ├── src/
    │   ├── app.js              # Express app factory, CORS, JSON parser, 404 & error middleware
    │   ├── server.js           # Env check, DB connection, HTTP server & graceful shutdown
    │   ├── config/database.js  # Mongoose connection helper
    │   ├── models/             # User & Transaction Mongoose schemas + indexes
    │   ├── validators/         # Input & ObjectId validation rules
    │   ├── middleware/         # JWT auth guard & centralized error handler
    │   ├── controllers/        # Auth & transaction request handlers
    │   ├── services/           # MongoDB aggregation for cash flow dashboard
    │   └── routes/index.js     # /api route definitions
    └── tests/                  # Node.js built-in test runner unit & API integration tests
```

### API Reference (Prefix: `/api`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | No | Service health check |
| `POST` | `/auth/register` | No | Create business owner account & issue JWT |
| `POST` | `/auth/login` | No | Authenticate user & issue JWT |
| `GET` | `/auth/me` | Yes | Get current user profile |
| `GET` | `/dashboard` | Yes | Get balance, monthly totals, pending totals, and 12-month chart series |
| `GET` | `/transactions` | Yes | List transactions with `page`, `limit`, `type`, `paymentStatus`, `search` |
| `POST` | `/transactions` | Yes | Create a new transaction |
| `PUT` | `/transactions/:id` | Yes | Update an existing transaction owned by the business |
| `DELETE` | `/transactions/:id` | Yes | Delete a transaction owned by the business |

### Key Design Rules
- Money is converted to **integer paise** (`Math.round(amount * 100)`) on write to avoid IEEE-754 floating-point drift.
- Cash balance sums `completed` transactions dated up to the end of today in `Asia/Kolkata` (`IST`), keeping `pending` receivables/payables tracked separately.
- Multi-tenant isolation is enforced server-side by scoping every query and mutation to `req.user.businessId` from the verified JWT.

## Installation & Execution Instructions

### Option 1: Run with Docker Compose (Recommended)
Prerequisites: Docker Desktop / Docker Engine with Docker Compose v2+.

1. *(Optional)* Copy the example environment file and set your own `JWT_SECRET`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Pull and start all services (`mongo`, `server`, `client`) using the published Docker Hub images (`jayantmule02/cashflow360-server:latest` and `jayantmule02/cashflow360-client:latest`):
   ```bash
   docker compose pull
   docker compose up -d
   ```
3. Open the application in your browser at **http://localhost:8080**.
4. To stop all containers:
   ```bash
   docker compose down
   ```

### Option 2: Run Locally Without Docker
Prerequisites: Node.js 22+ and a running MongoDB instance.

1. Configure backend environment variables:
   ```bash
   cp server/.env.example server/.env
   # Edit server/.env to set MONGODB_URI and a strong JWT_SECRET
   ```
2. Start the backend API:
   ```bash
   cd server
   npm install
   npm run dev
   ```
3. In a second terminal, start the React frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Open **http://localhost:5173** (Vite proxies `/api` requests to `http://localhost:5000`).

### Option 3: Deploy on Kubernetes (`kind`)
Prerequisites: `docker`, `kind`, and `kubectl`.

#### Kubernetes Manifests (`k8s/`)
| File | Resource(s) | Purpose |
|---|---|---|
| `k8s/namespace.yaml` | `Namespace` (`cashflow360`) | Isolates all CashFlow360 workloads in the `cashflow360` namespace |
| `k8s/mongodb.yaml` | `Service` (`mongo`), `PersistentVolumeClaim` (`mongo-data-pvc`, `5Gi`), `StatefulSet` (`mongo:7`) | Persistent MongoDB database with `mongosh` readiness & liveness probes |
| `k8s/server-config.yaml` | `ConfigMap` (`cashflow360-server-config`), `Secret` (`cashflow360-server-secret`) | Supplies `PORT`, `MONGODB_URI`, `CLIENT_URL`, and `JWT_SECRET` |
| `k8s/server.yaml` | `Deployment` (`cashflow360-server`, 2 replicas), `Service` (`ClusterIP` on port `5000`) | Runs `jayantmule02/cashflow360-server:latest` with `/api/health` probes |
| `k8s/client.yaml` | `Deployment` (`cashflow360-client`, 2 replicas), `Service` (`ClusterIP` on port `80`) | Runs `jayantmule02/cashflow360-client:latest` with `API_UPSTREAM` set to `cashflow360-server.cashflow360.svc.cluster.local:5000` and `/` probes |

#### Run Manually on a `kind` Cluster
1. Create a local `kind` cluster:
   ```bash
   kind create cluster --name cashflow360
   kubectl cluster-info --context kind-cashflow360
   ```
2. Apply the Kubernetes manifests:
   ```bash
   kubectl apply -f k8s/namespace.yaml
   kubectl apply -f k8s/
   ```
3. Verify pods, PVCs, and services become ready:
   ```bash
   kubectl get pods,svc,pvc -n cashflow360 -w
   ```
4. Port-forward the client service to access the app locally:
   ```bash
   kubectl port-forward -n cashflow360 svc/cashflow360-client 8080:80
   ```
   Open **http://localhost:8080**.
5. To delete the `kind` cluster when finished:
   ```bash
   kind delete cluster --name cashflow360
   ```

### Option 4: GitOps Deployment with ArgoCD (`kind`)
The `ArgoCD/` directory automates deployment of the `k8s/` manifests directly from GitHub (`https://github.com/jayantmule03/Cashflow360.git`, branch `main`, path `k8s`).

#### ArgoCD Manifests (`ArgoCD/`)
| File | Resource | Details |
|---|---|---|
| `ArgoCD/projects/cashflow360.yaml` | `AppProject` (`cashflow360-project`) | Restricts source repo to `https://github.com/jayantmule03/Cashflow360.git` and destination to namespace `cashflow360`, with `cashflow360-project-admins` RBAC policy |
| `ArgoCD/applications/cashflow360-app.yaml` | `Application` (`cashflow360`) | Watches `path: k8s` on `main` and deploys to `cashflow360` with `automated` sync (`prune: true`, `selfHeal: true`, `CreateNamespace=true`) |

#### Deploy ArgoCD & Sync CashFlow360 on `kind`
1. Ensure your `kind` cluster is running, then install ArgoCD into the `argocd` namespace:
   ```bash
   kubectl create namespace argocd
   kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
   kubectl wait --for=condition=available --timeout=180s deployment/argocd-server -n argocd
   ```
2. Apply the ArgoCD `AppProject` and `Application`:
   ```bash
   kubectl apply -f ArgoCD/projects/cashflow360.yaml
   kubectl apply -f ArgoCD/applications/cashflow360-app.yaml
   ```
3. Check sync and workload status:
   ```bash
   kubectl get applications -n argocd
   kubectl get pods,svc -n cashflow360
   ```
4. *(Optional)* Open the ArgoCD Web UI (`admin` user):
   ```bash
   kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d
   kubectl port-forward svc/argocd-server -n argocd 8443:443
   ```
   Open **https://localhost:8443** (username `admin`, password from above).
5. Port-forward the CashFlow360 frontend service:
   ```bash
   kubectl port-forward -n cashflow360 svc/cashflow360-client 8080:80
   ```
   Open **http://localhost:8080**.

## Screenshots & Demonstration

- **Live Local URL (Docker / `kind` port-forward)**: `http://localhost:8080`

### 1. Sign-In & Account Registration
![CashFlow360 Sign-In Screen](docs/screenshots/01-login.png)

### 2. Cash Flow Dashboard & Monthly Chart
![CashFlow360 Dashboard Summary and Monthly Bar Chart](docs/screenshots/02-dashboard-summary-chart.png)

### 3. Add / Edit Transaction Form & Filters
![CashFlow360 Add Transaction Form and Search Filters](docs/screenshots/03-add-transaction-form.png)

### 4. Transactions Ledger (Search, Filter, Edit & Delete)
![CashFlow360 Transactions Table](docs/screenshots/04-transactions-table.png)

### 5. Empty State & Delete Feedback
![CashFlow360 Dashboard Empty State](docs/screenshots/05-dashboard-empty-state.png)

## Testing & Known Limitations

### Automated Tests
The backend includes unit tests (validators, IST date cutoff, auth middleware, error handler) and end-to-end HTTP + MongoDB integration tests (registration, duplicate email handling, login, transaction CRUD, search/filters, dashboard aggregation, and multi-tenant isolation) using Node's built-in test runner (`node --test`).

Run the test suite inside the running Docker Compose stack:
```bash
docker compose exec -T server npm test
```
Or locally with Node 22 and MongoDB:
```bash
cd server && npm test
```

### Known Limitations
- **Token Storage**: The JWT is stored in browser `localStorage` for simplicity rather than `HttpOnly` cookies.
- **No Rate Limiting**: Auth endpoints (`/api/auth/login`, `/api/auth/register`) do not yet include request rate limiting.
- **Single User per Business on Sign-up**: Registration creates a new `businessId` per account; inviting additional team members (`accountant` role) to an existing business is not yet exposed in the UI.
- **No CSV/PDF Export or Opening Balance**: Historical opening balance and downloadable accounting reports are planned future enhancements.

## Code0 AI Development Tool Usage

> Document 3–5 concrete development activities where you used the **Code0 VS Code extension** during this project before submitting:

1. **Activity 1 — [Title, e.g., Backend Architecture & Validation Scaffolding]**
   - **How Code0 helped**: *[Describe what you asked Code0 and what it generated or suggested]*
   - **Independently verified**: *[Describe how you tested/reviewed it]*
   - **Outcome**: *[Final result]*
2. **Activity 2 — [Title, e.g., Docker Compose & Nginx Proxy Debugging]**
   - **How Code0 helped**: *[Describe]*
   - **Independently verified**: *[Describe]*
   - **Outcome**: *[Final result]*
3. **Activity 3 — [Title, e.g., Dashboard Edit/Search/Filter UI Implementation]**
   - **How Code0 helped**: *[Describe]*
   - **Independently verified**: *[Describe]*
   - **Outcome**: *[Final result]*
4. **Activity 4 — [Title, e.g., Automated API & Validation Test Suite]**
   - **How Code0 helped**: *[Describe]*
   - **Independently verified**: *[Describe]*
   - **Outcome**: *[Final result]*
