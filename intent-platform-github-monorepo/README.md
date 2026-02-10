# Intent Platform – Enterprise Monorepo

This repository contains the full intent-based platform.

## Components
- backend/ : FastAPI, Kafka (EOS), Postgres, OPA, CQRS
- frontend/ : Role-based React UI
- frontend-enterprise-ui/ : Auth, dashboards, theming
- mobile/ : Native Flutter app (inside enterprise UI zip)

## Local Run
docker compose up
cd backend && uvicorn app:app --reload
cd frontend && npm install && npm run dev
