import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export enum SeatStatus {
  AVAILABLE = 'available',
  RESERVED = 'reserved',
  BOOKED = 'booked',
}

export interface ISeat {
  event: Types.ObjectId;
  seatNumber: string;
  row?: string;
  section: string;
  status: SeatStatus;
  reservedBy?: Types.ObjectId | null;
  reservedUntil?: Date | null;
  booking?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type SeatModel = Model<ISeat>;
export type SeatDocument = HydratedDocument<ISeat>;

const stripInternalFields = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  Reflect.deleteProperty(ret, '__v');
  return ret;
};

const seatSchema = new Schema<ISeat, SeatModel>(
  {
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event is required'],
    },
    seatNumber: {
      type: String,
      required: [true, 'Seat number is required'],
      trim: true,
      uppercase: true,
      minlength: [1, 'Seat number cannot be empty'],
      maxlength: [20, 'Seat number must be at most 20 characters long'],
    },
    row: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [10, 'Row must be at most 10 characters long'],
    },
    section: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'standard',
      maxlength: [50, 'Section must be at most 50 characters long'],
    },
    status: {
      type: String,
      enum: Object.values(SeatStatus),
      default: SeatStatus.AVAILABLE,
    },
    reservedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reservedUntil: {
      type: Date,
      default: null,
    },
    booking: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripInternalFields },
    toObject: { transform: stripInternalFields },
  }
);

seatSchema.index({ event: 1, seatNumber: 1 }, { unique: true });

export const Seat =
  (mongoose.models.Seat as SeatModel | undefined) ??
  mongoose.model<ISeat, SeatModel>('Seat', seatSchema);
