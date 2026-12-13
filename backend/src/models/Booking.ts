import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export enum BookingStatus {
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
}

export const BOOKING_CONSTRAINTS = {
  MIN_TICKETS: 1,
  MIN_TOTAL_PRICE: 0,
} as const;

export interface IBooking {
  user: Types.ObjectId;
  event: Types.ObjectId;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

type BookingModel = Model<IBooking>;
export type BookingDocument = HydratedDocument<IBooking>;

const stripInternalFields = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  Reflect.deleteProperty(ret, '__v');
  return ret;
};

const bookingSchema = new Schema<IBooking, BookingModel>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event is required'],
    },
    tickets: {
      type: Number,
      required: [true, 'Ticket count is required'],
      min: [
        BOOKING_CONSTRAINTS.MIN_TICKETS,
        `At least ${BOOKING_CONSTRAINTS.MIN_TICKETS} ticket must be booked`,
      ],
      validate: {
        validator: Number.isInteger,
        message: 'Ticket count must be a whole number',
      },
    },
    totalPrice: {
      type: Number,
      required: [true, 'Total price is required'],
      min: [
        BOOKING_CONSTRAINTS.MIN_TOTAL_PRICE,
        'Total price cannot be negative',
      ],
      validate: {
        validator: Number.isFinite,
        message: 'Total price must be a finite number',
      },
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: Object.values(BookingStatus),
      default: BookingStatus.CONFIRMED,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripInternalFields },
    toObject: { transform: stripInternalFields },
  }
);

bookingSchema.index({ user: 1, bookedAt: -1 });
bookingSchema.index({ event: 1, status: 1 });

export const Booking =
  (mongoose.models.Booking as BookingModel | undefined) ??
  mongoose.model<IBooking, BookingModel>('Booking', bookingSchema);
