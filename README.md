# Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** (`RED → GREEN → REFACTOR`) with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Node.js + Express + TypeScript + MongoDB + Mongoose** on the backend.

---

## Local URLs & Ports

| Service | Local URL | Purpose |
| :--- | :--- | :--- |
| **Frontend Website (Vite)** | `http://localhost:5173` | React web application UI |
| **Backend REST API (Express)** | `http://localhost:5000/api` | Authenticated REST API endpoints |
| **Backend Health Check** | `http://localhost:5000/health` | Returns `{ "status": "ok" }` |
| **MongoDB Database** | `mongodb://localhost:27017/event_ticket_booking` | Local persistent database |

### Key Frontend Routes
- `/` — Landing page & featured event categories
- `/register` — Create a new user account
- `/login` — Sign in with email & password
- `/events` — Upcoming events catalog & multi-filter search
- `/events/:id` — Event details, ticket booking, and interactive seat map
- `/bookings` — Booking history, GPay/UPI & Card checkout modal, Digital E-Ticket pass, refunds & cancellations
- `/profile` — View and update user profile
- `/admin` — Admin Studio Dashboard (Reports, Events & Seats management, Users, All Bookings)

---

## Tech Stack

### Backend (`backend/`)
- **Runtime & Framework:** Node.js, Express.js, TypeScript
- **Database:** MongoDB, Mongoose
- **Authentication & Validation:** JWT (`jsonwebtoken`), `bcryptjs`, Zod, CORS, `dotenv`
- **Testing & Quality:** Jest, Supertest, `mongodb-memory-server`, ESLint (`eslint`)

### Frontend (`frontend/`)
- **UI & Build:** React 19, TypeScript, Vite, Tailwind CSS, React Router (`react-router-dom`)
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`

---

## Key Features

- **User Authentication & RBAC:** Secure registration (`POST /api/auth/register`), login (`POST /api/auth/login`), hashed passwords with `bcryptjs`, JWT bearer authentication, and role-based access control (`user` vs `admin`).
- **Event Discovery & Search:** Browse upcoming events and filter by event name, venue, category (`concert`, `conference`, `sports`, `theatre`), date range, and price range in Indian Rupees (`₹` / `INR`).
- **Ticket Booking & Business Rules:** Enforces unique `eventCode`, prevents booking past events, validates whole-number ticket counts (`>= 1`) against live `seatsAvailable`, calculates total price, and restores seats on user cancellation.
- **Interactive Seat Map:** Supports numbered seat creation by admins and 10-minute temporary reservations, confirmation, and release flows.
- **Payment Checkout & E-Ticket Pass:** Integrated checkout modal supporting **GPay / UPI** and **Credit / Debit Card** validation, sandbox transaction confirmation/failure simulation, idempotent payment creation, webhook verification (`x-payment-signature`), refunds, and verified digital e-ticket passes.
- **Admin Dashboard:** Sales revenue and booking summary reports, full event CRUD, seat inventory & numbered seat map tools, user role toggling (`user` ↔ `admin`), and status-filtered booking inspection.

---

## Project Structure

```text
Incubyte-Event-Ticket-Booking-System/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment validation, MongoDB & test DB config
│   │   ├── controllers/     # Route request handlers (auth, event, booking, seat, payment, admin)
│   │   ├── middleware/      # JWT auth, role authorization, Zod validation, centralized error handler
│   │   ├── models/          # Mongoose schemas (User, Event, Booking, Seat, Payment)
│   │   ├── routes/          # Express API routers
│   │   ├── scripts/         # Database seed script (seed.ts)
│   │   ├── services/        # Business logic & atomic database operations
│   │   ├── utils/           # AppError, asyncHandler, JWT, password, Mongo helpers
│   │   ├── validators/      # Zod schemas for request validation
│   │   ├── app.ts           # Express app setup, CORS & route wiring
│   │   └── server.ts        # Server startup & graceful shutdown
│   ├── tests/               # Jest + Supertest unit, integration, concurrency & security tests
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── public/images/       # Hero and per-event photography banners
│   ├── src/
│   │   ├── api/             # Typed REST API client & resource modules
│   │   ├── components/      # Navbar, ProtectedRoute, Alert, CheckoutModal
│   │   ├── context/         # AuthContext with localStorage persistence
│   │   ├── pages/           # Home, Login, Register, Profile, Events, EventDetail, Bookings, Admin
│   │   ├── utils/           # INR currency & date formatters, event banner themes
│   │   └── App.tsx          # React Router configuration
│   ├── tests/               # Vitest + React Testing Library test suites
│   ├── .env.example
│   └── package.json
│
└── README.md
```

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended) & **npm**
- **MongoDB** running locally on `mongodb://localhost:27017` (or a MongoDB Atlas URI)

### 1. Clone & Install Dependencies

```powershell
git clone https://github.com/palaksheth9114-rgb/Incubyte-Event-Booking-Ticket-ystem.git
cd Incubyte-Event-Ticket-Booking-System

npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/event_ticket_booking
MONGO_URI_TEST=mongodb://localhost:27017/event_ticket_booking_test
JWT_SECRET=replace_with_a_secure_secret_at_least_16_chars
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
PAYMENT_WEBHOOK_SECRET=replace_with_webhook_signing_secret
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Seed Sample Events & Admin Account

Populate MongoDB with **11 upcoming Indian events** (in INR), numbered seats, and a default Admin account:

```powershell
npm --prefix backend run seed
```

**Seeded Admin Credentials:**
- **Email:** `admin@eventticket.com`
- **Password:** `Admin@1234`

### 4. Start Both Servers

Run backend and frontend in two separate terminals:

```powershell
# Terminal 1 — Start Backend API (http://localhost:5000)
npm --prefix backend run dev

# Terminal 2 — Start Frontend Website (http://localhost:5173)
npm --prefix frontend run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Testing, Linting & Production Build

### Backend (`backend/`)

```powershell
# Run all Jest + Supertest suites (uses in-memory MongoDB)
npm --prefix backend test

# Run tests with coverage report
npm --prefix backend run test:coverage

# Run ESLint
npm --prefix backend run lint

# Build TypeScript output (dist/)
npm --prefix backend run build
```

### Frontend (`frontend/`)

```powershell
# Run all Vitest + React Testing Library tests
npm --prefix frontend test

# Run TypeScript check + Vite production build (dist/)
npm --prefix frontend run build
```

---

## REST API Endpoints

### Health
- `GET /health` — Service health status

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Authenticate user and receive JWT
- `GET /api/auth/profile` — Get authenticated user's profile
- `PATCH /api/auth/profile` — Update authenticated user's name or email

### Events & Seats (`/api/events`) *(Protected)*
- `GET /api/events` — List all upcoming events
- `GET /api/events/search` — Search events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`)
- `GET /api/events/:id` — Get single event details
- `POST /api/events` — Create an event *(Admin only)*
- `PUT /api/events/:id` — Update event details *(Admin only)*
- `DELETE /api/events/:id` — Delete an event *(Admin only)*
- `POST /api/events/:id/add-seats` — Add general seat inventory *(Admin only)*
- `POST /api/events/:id/book` — Book tickets for an event
- `GET /api/events/:id/seats` — List available numbered seats
- `POST /api/events/:id/seats` — Create numbered seats *(Admin only)*
- `POST /api/events/:id/seats/reserve` — Temporarily reserve seats
- `POST /api/events/:id/seats/confirm` — Confirm reserved seats
- `POST /api/events/:id/seats/release` — Release reserved seats

### Bookings (`/api/bookings`) *(Protected)*
- `GET /api/bookings/me` — View logged-in user's bookings
- `POST /api/bookings/:id/cancel` — Cancel own booking and return seats

### Payments (`/api/payments`)
- `POST /api/payments/create` — Create a sandbox payment *(Protected)*
- `POST /api/payments/:id/confirm` — Confirm payment outcome (`succeeded` / `failed`) *(Protected)*
- `POST /api/payments/:id/refund` — Refund a succeeded payment *(Protected)*
- `GET /api/payments/me` — List logged-in user's payments *(Protected)*
- `POST /api/payments/webhook` — Verify signed webhook event (`x-payment-signature`)

### Admin (`/api/admin`) *(Admin only)*
- `GET /api/admin/users` — List all users
- `PATCH /api/admin/users/:id/role` — Update a user's role (`user` / `admin`)
- `GET /api/admin/events` — List all events
- `GET /api/admin/bookings` — List all bookings (optional `?status=confirmed|cancelled`)
- `GET /api/admin/reports/sales` — Revenue, tickets sold & per-event breakdown
- `GET /api/admin/reports/bookings` — Booking status & inventory summary
