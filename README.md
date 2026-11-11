# SyncWash

## Authentication

The Laravel API handles authentication with Sanctum personal access tokens.
The React login page posts the customer's phone number and password to
`POST /api/login`, saves the returned token in browser storage, then sends it
as a bearer token when requesting `GET /api/me` and `POST /api/logout`.

Run the backend from `backend` with `php artisan serve` (port 8000) and the
frontend from `frontend` with `npm run dev` (port 5173). Copy
`backend/.env.example` to `.env` and set `CORS_ALLOWED_ORIGINS` to the frontend
origin(s). Copy `frontend/.env.example` to `.env` and set
`VITE_API_BASE_URL` to the API base URL, ending in `/api`. The frontend defaults
to `http://127.0.0.1:8000/api`.

Sign-in expects a Philippine mobile number in `09XXXXXXXXX` format. A failed
sign-in displays the API error; the customer dashboard checks the saved token
on load and requires a valid session.

## Laundry orders

Staff can select Wash, Dry, or both for an order, with Downy and Fabcon as
optional per-piece add-ons. Weight is recorded for the order but does not affect
the price. Service prices are flat rates for the selected options (including
the selected Dry weight tier); add-on prices are multiplied by piece count.
Orders move through Received, Washing, Rinsing, Spinning, Drying, Folding,
Complete, and Picked Up in sequence.
A completion notice is recorded only when an order reaches Complete.
Delivering that notice by SMS requires an SMS provider, which is not configured
in this project.

Apply database changes from `backend` with `php artisan migrate`. The order
service/add-on migration preserves existing orders and backfills their current
service into the new relation tables.