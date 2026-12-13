import mongoose from 'mongoose';
import { Booking, BookingStatus } from '../src/models/Booking';

describe('Booking Model', () => {
  const validBookingData = {
    user: new mongoose.Types.ObjectId(),
    event: new mongoose.Types.ObjectId(),
    tickets: 2,
    totalPrice: 99.98,
    bookedAt: new Date('2026-12-15T10:00:00.000Z'),
  };

  it('creates a valid booking with default confirmed status', () => {
    const booking = new Booking(validBookingData);
    const error = booking.validateSync();

    expect(error).toBeUndefined();
    expect(booking.tickets).toBe(2);
    expect(booking.totalPrice).toBe(99.98);
    expect(booking.status).toBe(BookingStatus.CONFIRMED);
  });

  it('strips __v when serialized to JSON', () => {
    const booking = new Booking(validBookingData);
    const serialized = booking.toJSON() as unknown as Record<string, unknown>;

    expect(serialized.tickets).toBe(2);
    expect(serialized.__v).toBeUndefined();
  });

  it('fails validation when required fields are missing', () => {
    const emptyBooking = new Booking({});
    const error = emptyBooking.validateSync();

    expect(error).toBeDefined();
    expect(error?.errors.user).toBeDefined();
    expect(error?.errors.event).toBeDefined();
    expect(error?.errors.tickets).toBeDefined();
    expect(error?.errors.totalPrice).toBeDefined();
  });

  it('rejects zero, negative, or fractional ticket counts', () => {
    const zeroTickets = new Booking({ ...validBookingData, tickets: 0 });
    expect(zeroTickets.validateSync()?.errors.tickets).toBeDefined();

    const negativeTickets = new Booking({ ...validBookingData, tickets: -2 });
    expect(negativeTickets.validateSync()?.errors.tickets).toBeDefined();

    const fractionalTickets = new Booking({
      ...validBookingData,
      tickets: 1.5,
    });
    expect(fractionalTickets.validateSync()?.errors.tickets).toBeDefined();
  });

  it('rejects negative totalPrice and invalid booking status', () => {
    const negativePrice = new Booking({ ...validBookingData, totalPrice: -10 });
    expect(negativePrice.validateSync()?.errors.totalPrice).toBeDefined();

    const invalidStatus = new Booking({
      ...validBookingData,
      status: 'pending',
    });
    expect(invalidStatus.validateSync()?.errors.status).toBeDefined();
  });
});
