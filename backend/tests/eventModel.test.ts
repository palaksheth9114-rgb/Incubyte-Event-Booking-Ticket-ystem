import { Event } from '../src/models/Event';

describe('Event Model', () => {
  const validEventData = {
    eventCode: '  rock-2027  ',
    name: '  Rock Night Live  ',
    venue: '  City Arena  ',
    category: '  CONCERT  ',
    dateTime: new Date('2027-06-15T19:30:00.000Z'),
    ticketPrice: 49.99,
    seatsAvailable: 250,
  };

  it('validates and normalizes a valid event document', () => {
    const event = new Event(validEventData);
    const error = event.validateSync();

    expect(error).toBeUndefined();
    expect(event.eventCode).toBe('ROCK-2027');
    expect(event.name).toBe('Rock Night Live');
    expect(event.venue).toBe('City Arena');
    expect(event.category).toBe('concert');
    expect(event.ticketPrice).toBe(49.99);
    expect(event.seatsAvailable).toBe(250);
  });

  it('allows zero ticketPrice and zero seatsAvailable as valid boundary values', () => {
    const freeEvent = new Event({
      ...validEventData,
      ticketPrice: 0,
      seatsAvailable: 0,
    });

    expect(freeEvent.validateSync()).toBeUndefined();
  });

  it('configures unique index on eventCode', () => {
    const eventCodePath = Event.schema.path('eventCode');
    expect(eventCodePath.options.unique).toBe(true);
  });

  it('strips __v when serialized to JSON', () => {
    const event = new Event(validEventData);
    const serialized = event.toJSON() as unknown as Record<string, unknown>;

    expect(serialized.eventCode).toBe('ROCK-2027');
    expect(serialized.__v).toBeUndefined();
  });

  it('fails validation when required fields are missing', () => {
    const emptyEvent = new Event({});
    const error = emptyEvent.validateSync();

    expect(error).toBeDefined();
    expect(error?.errors.eventCode).toBeDefined();
    expect(error?.errors.name).toBeDefined();
    expect(error?.errors.venue).toBeDefined();
    expect(error?.errors.category).toBeDefined();
    expect(error?.errors.dateTime).toBeDefined();
    expect(error?.errors.ticketPrice).toBeDefined();
    expect(error?.errors.seatsAvailable).toBeDefined();
  });

  it('fails validation for negative ticketPrice or negative/fractional seatsAvailable', () => {
    const negativePrice = new Event({ ...validEventData, ticketPrice: -5 });
    expect(negativePrice.validateSync()?.errors.ticketPrice).toBeDefined();

    const negativeSeats = new Event({ ...validEventData, seatsAvailable: -1 });
    expect(negativeSeats.validateSync()?.errors.seatsAvailable).toBeDefined();

    const fractionalSeats = new Event({
      ...validEventData,
      seatsAvailable: 10.5,
    });
    expect(fractionalSeats.validateSync()?.errors.seatsAvailable).toBeDefined();
  });
});
