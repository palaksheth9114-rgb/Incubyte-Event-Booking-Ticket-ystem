import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export enum BookingStatus {
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
}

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
      min: [1, 'At least 1 ticket must be booked'],
      validate: {
        validator: Number.isInteger,
        message: 'Ticket count must be a whole number',
      },
    },
    totalPrice: {
      type: Number,
      required: [true, 'Total price is required'],
      min: [0, 'Total price cannot be negative'],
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

export const Booking =
  (mongoose.models.Booking as BookingModel | undefined) ??
  mongoose.model<IBooking, BookingModel>('Booking', bookingSchema);
