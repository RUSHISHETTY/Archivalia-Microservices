# Archivalia Library frontend

React + TypeScript frontend for the Archivalia microservices. The browser sends all API requests through the API Gateway; it does not call Eureka or individual services directly.

## Run locally

1. Start the API Gateway and the required backend services.
2. Copy `.env.example` to `.env.local` if the gateway is not at `http://localhost:8080`, then set `VITE_API_BASE_URL` to the gateway origin.
3. Run `npm ci` and `npm run dev`.

The gateway must allow the local Vite origin (`http://localhost:5173`) in `APP_CORS_ALLOWED_ORIGINS`.

## Render

The root `render.yaml` defines this app as a static site. It injects the API Gateway's Render hostname at build time and sets the Gateway's CORS allowlist to the frontend's configured Render hostname. The deployment uses `npm ci` and `npm run build`, then publishes `dist`.

Registration uses the backend's university-email and password requirements. Fine settlement is explicitly a demo action: the current backend records a fine as paid but does not process a real payment.
