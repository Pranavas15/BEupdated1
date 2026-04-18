# Planner Frontend

Simple React frontend for the Planner backend APIs.

## Run

1. Start backend at `http://localhost:8080`.
2. In this folder run:
   - `npm install`
   - `npm run dev`
3. Open `http://localhost:5173`.

The Vite dev server proxies `/api/*` calls to `http://localhost:8080`.

## Optional explicit backend URL

If you want frontend to call backend directly (without proxy), create `.env` in this folder:

`VITE_API_BASE_URL=http://localhost:8080`
