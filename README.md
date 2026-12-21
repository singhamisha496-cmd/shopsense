# ShopSense – Multi-Vendor E-Commerce Analytics Platform

ShopSense is a multi-vendor marketplace application with separate Admin, Vendor and Customer experiences, inventory and order workflows, and an Executive Business Intelligence dashboard.

## Live application

- Frontend: https://shopsense-frontend-varx.onrender.com
- Backend API: https://shopsense-nn4g.onrender.com
- API documentation: https://shopsense-nn4g.onrender.com/docs

## Project documentation

- [ShopSense Internship Project Report (PDF)](docs/ShopSense_Internship_Report_Team_A.pdf)

## Technology stack

- Frontend: Next.js, React, Recharts
- Backend: FastAPI
- Database: MongoDB
- Analytics: Python data processing and a separate synthetic 100K transaction benchmark

## Main application areas

- Admin: marketplace overview, vendor and product management, orders, warehouses, inventory turnover and analytics.
- Vendor: vendor dashboard, products, inventory, reorder insights and order history.
- Customer: product discovery, cart, checkout and order history.
- Executive BI: live marketplace analytics from MongoDB and a separately selectable synthetic benchmark dataset.

## Local setup

### 1. Backend

Requirements: Python 3.11+ and MongoDB running locally.

In PowerShell:

```powershell
cd backend
python -m venv venv
.\\venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --reload
```

The API runs at http://127.0.0.1:8000. API documentation is available at http://127.0.0.1:8000/docs.

Edit `backend/.env` with your MongoDB connection string and a strong JWT secret before using the app.

### 2. Frontend

In a second PowerShell terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

The frontend runs at http://localhost:3000.

## Environment variables

### Backend

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection URI |
| `DATABASE_NAME` | MongoDB database name (default: shopsense) |
| `SHOPSense_JWT_SECRET` | Secret used to sign authentication tokens; keep private |
| `ENVIRONMENT` | Runtime environment, e.g. development or production |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |

### Frontend

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the FastAPI backend, without a trailing slash |

Never commit real `.env` or `.env.local` files, database credentials, JWT secrets, or production tokens.

## Production deployment outline

1. Provision a MongoDB database (for example MongoDB Atlas) and configure network access securely.
2. Deploy the FastAPI backend and set its environment variables in the hosting provider.
3. Set `CORS_ORIGINS` to the exact deployed frontend origin(s), including HTTPS.
4. Deploy the Next.js frontend and set `NEXT_PUBLIC_API_URL` to the deployed backend HTTPS URL.
5. Verify `/health`, `/health/database`, `/docs`, login for each role, order checkout and order history, and Executive BI in live mode.
6. Keep the synthetic benchmark separate from live marketplace data.

## Verification notes

The project history includes prior security smoke and mutation-security test runs (55 total passing checks), a 100K synthetic transaction dataset validation, and a Locust load test. Run the current branch's tests and a production build again after final configuration changes; previous test results do not automatically validate later changes.

## Repository workflow

The active development branch is `ui/shopsense-auth-refresh`. Pull the latest branch before local verification:

```powershell
git pull origin ui/shopsense-auth-refresh
```
