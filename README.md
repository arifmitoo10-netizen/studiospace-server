# StudioSpace — Server (Express + MongoDB)

REST API for the StudioSpace marketplace. Client repo: https://github.com/your-username/studiospace-client

## Features

- JWT stored in an **HTTPOnly cookie**; protected routes respond `401 Unauthorized`
- Studios CRUD with owner-only update/delete, search, category, price and sort filters
- Bookings with **overlap detection** against Confirmed bookings (`409` with a clear message)
- Host booking management (confirm / complete / decline) and dashboard stats
- Wishlist toggle and one-review-per-user rating recalculation

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in (`JWT_SECRET` must match the client)
3. `npm run seed` (optional demo studios) then `npm run dev`

## Endpoints

| Method | Path | Auth |
| --- | --- | --- |
| POST | `/api/auth/jwt`, `/api/auth/logout` | token / – |
| GET | `/api/studios` (`?search&category&minPrice&maxPrice&sort&limit&featured`) | – |
| GET | `/api/studios/:id` | – |
| GET | `/api/studios/mine` | ✅ |
| POST / PUT / DELETE | `/api/studios`, `/api/studios/:id` | ✅ owner |
| POST | `/api/studios/:id/reviews` | ✅ |
| GET | `/api/bookings/slots?studioId&date` | – |
| POST | `/api/bookings` | ✅ |
| GET | `/api/bookings/mine`, `/host`, `/stats` | ✅ |
| PATCH | `/api/bookings/:id/cancel`, `/api/bookings/:id/status` | ✅ |
| GET / POST | `/api/wishlist`, `/api/wishlist/:studioId` | ✅ |
