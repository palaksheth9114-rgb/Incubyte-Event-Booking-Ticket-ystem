# Antigravity Conversation 3

## My Prompt
Create the Booking Management API (`POST /api/events/:id/book`, `GET /api/bookings/me`, and `POST /api/bookings/:id/cancel`). Enforce rules so past events cannot be booked, tickets must be a whole number of at least 1 within available seats, booking stores totalPrice and status, and only the booking owner can cancel before the event starts.

## AI Response
I implemented the Booking Management API with atomic seat inventory updates and full ownership/timing validations across the following files:

1. **Booking Model**
   - **`backend/src/models/Booking.ts`**: Created the Mongoose `Booking` schema tracking `user`, `event`, `tickets` (integer `>= 1`), `totalPrice` (`>= 0`), `bookedAt`, and `status` (`confirmed` | `cancelled`), with compound indexes on `{ user: 1, bookedAt: -1 }` and `{ event: 1, status: 1 }`.

2. **Validators**
   - **`backend/src/validators/bookingValidators.ts`**: Added `bookTicketsSchema` (requiring an integer `tickets >= 1`) and `bookingIdParamSchema` (validating Mongo ObjectId format).

3. **Booking Business Logic & Atomic Concurrency Protection**
   - **`backend/src/services/bookingService.ts`**: Implemented:
     - `bookEventTickets()` — Rejects booking past events, atomically decrements `seatsAvailable` using `Event.findOneAndUpdate({ _id, seatsAvailable: { $gte: tickets }, dateTime: { $gt: now } }, { $inc: { seatsAvailable: -tickets } })` to prevent overbooking, calculates `totalPrice = ticketPrice * tickets`, and rolls back seat inventory if saving the booking record fails.
     - `getUserBookings()` — Returns the logged-in user's bookings populated with event details.
     - `cancelUserBooking()` — Verifies ownership (only the user who created the booking can cancel), blocks double-cancellation (`400`), blocks cancelling after the event has started, marks status `cancelled`, and atomically restores `tickets` back to `event.seatsAvailable`.

4. **Controller & Routes**
   - **`backend/src/controllers/bookingController.ts`**, **`backend/src/routes/bookingRoutes.ts`**, and **`backend/src/routes/eventRoutes.ts`**:
     - `POST /api/events/:id/book` — Books `{ tickets }` for an upcoming event and returns `{ booking, seatsAvailable }` (`201`).
     - `GET /api/bookings/me` — Lists the authenticated user's bookings (`200`).
     - `POST /api/bookings/:id/cancel` — Cancels the user's booking and returns updated `{ booking, seatsAvailable }` (`200`).
   - Mounted `/api/bookings` in `backend/src/app.ts`.
