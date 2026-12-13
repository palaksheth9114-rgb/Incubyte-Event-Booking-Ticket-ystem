import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export const COMMON_EVENT_CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
] as const;

export const EVENT_CONSTRAINTS = {
  CODE_MIN_LENGTH: 2,
  CODE_MAX_LENGTH: 30,
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 150,
  VENUE_MIN_LENGTH: 2,
  VENUE_MAX_LENGTH: 200,
  CATEGORY_MIN_LENGTH: 2,
  CATEGORY_MAX_LENGTH: 50,
} as const;

export interface IEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

type EventModel = Model<IEvent>;
export type EventDocument = HydratedDocument<IEvent>;

const stripInternalFields = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  Reflect.deleteProperty(ret, '__v');
  return ret;
};

const eventSchema = new Schema<IEvent, EventModel>(
  {
    eventCode: {
      type: String,
      required: [true, 'Event code is required'],
      unique: true,
      trim: true,
      uppercase: true,
      minlength: [
        EVENT_CONSTRAINTS.CODE_MIN_LENGTH,
        `Event code must be at least ${EVENT_CONSTRAINTS.CODE_MIN_LENGTH} characters long`,
      ],
      maxlength: [
        EVENT_CONSTRAINTS.CODE_MAX_LENGTH,
        `Event code must be at most ${EVENT_CONSTRAINTS.CODE_MAX_LENGTH} characters long`,
      ],
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      minlength: [
        EVENT_CONSTRAINTS.NAME_MIN_LENGTH,
        `Event name must be at least ${EVENT_CONSTRAINTS.NAME_MIN_LENGTH} characters long`,
      ],
      maxlength: [
        EVENT_CONSTRAINTS.NAME_MAX_LENGTH,
        `Event name must be at most ${EVENT_CONSTRAINTS.NAME_MAX_LENGTH} characters long`,
      ],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      minlength: [
        EVENT_CONSTRAINTS.VENUE_MIN_LENGTH,
        `Venue must be at least ${EVENT_CONSTRAINTS.VENUE_MIN_LENGTH} characters long`,
      ],
      maxlength: [
        EVENT_CONSTRAINTS.VENUE_MAX_LENGTH,
        `Venue must be at most ${EVENT_CONSTRAINTS.VENUE_MAX_LENGTH} characters long`,
      ],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      lowercase: true,
      minlength: [
        EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH,
        `Category must be at least ${EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH} characters long`,
      ],
      maxlength: [
        EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH,
        `Category must be at most ${EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH} characters long`,
      ],
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time is required'],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [0, 'Ticket price cannot be negative'],
    },
    seatsAvailable: {
      type: Number,
      required: [true, 'Seats available is required'],
      min: [0, 'Seats available cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Seats available must be a whole number',
      },
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripInternalFields },
    toObject: { transform: stripInternalFields },
  }
);

export const Event =
  (mongoose.models.Event as EventModel | undefined) ??
  mongoose.model<IEvent, EventModel>('Event', eventSchema);
