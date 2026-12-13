import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export enum SeatStatus {
  AVAILABLE = 'available',
  RESERVED = 'reserved',
  BOOKED = 'booked',
}

export const SEAT_CONSTRAINTS = {
  SEAT_NUMBER_MIN_LENGTH: 1,
  SEAT_NUMBER_MAX_LENGTH: 20,
  ROW_MAX_LENGTH: 10,
  SECTION_MAX_LENGTH: 50,
  DEFAULT_SECTION: 'standard',
} as const;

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
      minlength: [
        SEAT_CONSTRAINTS.SEAT_NUMBER_MIN_LENGTH,
        'Seat number cannot be empty',
      ],
      maxlength: [
        SEAT_CONSTRAINTS.SEAT_NUMBER_MAX_LENGTH,
        `Seat number must be at most ${SEAT_CONSTRAINTS.SEAT_NUMBER_MAX_LENGTH} characters long`,
      ],
    },
    row: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [
        SEAT_CONSTRAINTS.ROW_MAX_LENGTH,
        `Row must be at most ${SEAT_CONSTRAINTS.ROW_MAX_LENGTH} characters long`,
      ],
    },
    section: {
      type: String,
      trim: true,
      lowercase: true,
      default: SEAT_CONSTRAINTS.DEFAULT_SECTION,
      maxlength: [
        SEAT_CONSTRAINTS.SECTION_MAX_LENGTH,
        `Section must be at most ${SEAT_CONSTRAINTS.SECTION_MAX_LENGTH} characters long`,
      ],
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
seatSchema.index({ event: 1, status: 1, reservedUntil: 1 });

export const Seat =
  (mongoose.models.Seat as SeatModel | undefined) ??
  mongoose.model<ISeat, SeatModel>('Seat', seatSchema);
