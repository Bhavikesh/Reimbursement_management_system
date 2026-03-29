# Reimbursement Management System

A full-stack reimbursement and expense management platform with role-based approvals, audit trail, and dashboard analytics.

## Repository Status (29 March 2026)

This commit includes:
- `client/` (frontend application)
- root `package.json`

Backend (`server/`) is intentionally excluded in this commit and will be pushed separately by a collaborator.

## Frontend (Client)

### Tech Stack
- React (Vite)
- React Router
- Context API
- Axios/fetch API integration (via `client/src/api`)

### Run Frontend Locally

```bash
npm install
npm run dev --prefix client
```

Or:

```bash
cd client
npm install
npm run dev
```

## Planned Backend Scope (Separate Push)

The backend folder contains Node.js/Express services with:
- Authentication and role guards
- Expense submission and approval flow
- Rules engine and approval routing
- Audit logging
- Database migrations

## Notes
- This repository follows a split contribution model for initial hackathon submission.
- Frontend and backend can be developed and pushed independently.
