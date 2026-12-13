# Antigravity Conversation 4

## My Prompt
Create the Seat Management API under events so admins can configure numbered seats for an event and users can view available seats, temporarily reserve selected seats with an expiration timeout, confirm reserved seats, or release them while preventing duplicate seat bookings.

## AI Response
I implemented the Seat Management API with atomic seat-state transitions and automatic expiration handling across the following files:

1. **Seat Model**
   - **`backend/src/models/Seat.ts`**: Created the Mongoose `Seat` schema storing `event`, normalized uppercase `seatNumber`, optional `row`, `section`, `status` (`available` | `reserved` | `booked`), `reservedBy`, and `reservedUntil`, with a compound unique index on `{ event: 1, seatNumber: 1 }` and reservation lookup index to prevent duplicate seats per event.

2. **Validators**
   - **`backend/src/validators/seatValidators.ts`**: Defined `createSeatsSchema` (accepting `seatNumbers` array and `section`) and `seatSelectionSchema` (validating non-empty `seatNumbers` arrays for reserve, confirm, and release actions).

3. **Seat Service (Reservation Expiration & Atomic Protection)**
   - **`backend/src/services/seatService.ts`**: Implemented:
     - `createEventSeats()` — Creates unique numbered seats for an event (`409` on duplicate seat numbers).
     - `listAvailableSeats()` — Automatically releases expired holds (`reservedUntil < now`) before returning currently `available` seats.
     - `reserveSeats()` — Releases expired holds and atomically transitions selected seats from `available` to `reserved` for the requesting user with a 10-minute `reservedUntil` window (`409` conflict with rollback if any selected seat is unavailable).
     - `confirmReservedSeats()` — Confirms active reservations owned by the user into `booked` status.
     - `releaseReservedSeats()` — Releases the user's active reserved seats back to `available`.

4. **Controller & Routes**
   - **`backend/src/controllers/seatController.ts` & `backend/src/routes/eventRoutes.ts`**: Wired all seat endpoints under `/api/events/:id/seats`:
     - `GET /api/events/:id/seats` — List available seats for an event.
     - `POST /api/events/:id/seats` — Create numbered seats for an event (Admin only).
     - `POST /api/events/:id/seats/reserve` — Temporarily reserve selected seats.
     - `POST /api/events/:id/seats/confirm` — Confirm reserved seats as booked.
     - `POST /api/events/:id/seats/release` — Release reserved seats.
