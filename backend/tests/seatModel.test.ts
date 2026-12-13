import mongoose from 'mongoose';
import { Seat, SeatStatus } from '../src/models/Seat';

describe('Seat Model', () => {
  const validSeatData = {
    event: new mongoose.Types.ObjectId(),
    seatNumber: '  a12 ',
    row: '  a ',
    section: '  VIP ',
  };

  it('validates and normalizes seatNumber, row, section, and default available status', () => {
    const seat = new Seat(validSeatData);
    const error = seat.validateSync();

    expect(error).toBeUndefined();
    expect(seat.seatNumber).toBe('A12');
    expect(seat.row).toBe('A');
    expect(seat.section).toBe('vip');
    expect(seat.status).toBe(SeatStatus.AVAILABLE);
    expect(seat.reservedBy).toBeNull();
    expect(seat.reservedUntil).toBeNull();
  });

  it('defaults section to standard when omitted', () => {
    const seat = new Seat({
      event: new mongoose.Types.ObjectId(),
      seatNumber: 'B1',
    });

    expect(seat.validateSync()).toBeUndefined();
    expect(seat.section).toBe('standard');
  });

  it('defines a compound unique index on event and seatNumber', () => {
    const indexes = Seat.schema.indexes();
    const hasCompoundUnique = indexes.some(
      ([fields, options]) =>
        fields.event === 1 &&
        fields.seatNumber === 1 &&
        options?.unique === true
    );

    expect(hasCompoundUnique).toBe(true);
  });

  it('strips __v when serialized to JSON', () => {
    const seat = new Seat(validSeatData);
    const serialized = seat.toJSON() as unknown as Record<string, unknown>;

    expect(serialized.seatNumber).toBe('A12');
    expect(serialized.__v).toBeUndefined();
  });

  it('fails validation when required fields are missing or status is invalid', () => {
    const emptySeat = new Seat({});
    const emptyError = emptySeat.validateSync();

    expect(emptyError?.errors.event).toBeDefined();
    expect(emptyError?.errors.seatNumber).toBeDefined();

    const invalidStatusSeat = new Seat({
      ...validSeatData,
      status: 'hold',
    });
    expect(invalidStatusSeat.validateSync()?.errors.status).toBeDefined();
  });
});
