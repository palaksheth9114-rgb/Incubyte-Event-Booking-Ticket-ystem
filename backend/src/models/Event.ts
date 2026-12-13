import mongoose, {
  HydratedDocument,
  Model,
  Schema,
  SchemaDefinitionProperty,
  Types,
} from 'mongoose';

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

const createBoundedStringField = (
  label: string,
  minLength: number,
  maxLength: number,
  extras: Partial<{
    unique: boolean;
    uppercase: boolean;
    lowercase: boolean;
  }> = {}
): SchemaDefinitionProperty<string> => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  minlength: [minLength, `${label} must be at least ${minLength} characters long`],
  maxlength: [maxLength, `${label} must be at most ${maxLength} characters long`],
  ...extras,
});

const stripInternalFields = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  Reflect.deleteProperty(ret, '__v');
  return ret;
};

const eventSchema = new Schema<IEvent, EventModel>(
  {
    eventCode: createBoundedStringField(
      'Event code',
      EVENT_CONSTRAINTS.CODE_MIN_LENGTH,
      EVENT_CONSTRAINTS.CODE_MAX_LENGTH,
      { unique: true, uppercase: true }
    ),
    name: createBoundedStringField(
      'Event name',
      EVENT_CONSTRAINTS.NAME_MIN_LENGTH,
      EVENT_CONSTRAINTS.NAME_MAX_LENGTH
    ),
    venue: createBoundedStringField(
      'Venue',
      EVENT_CONSTRAINTS.VENUE_MIN_LENGTH,
      EVENT_CONSTRAINTS.VENUE_MAX_LENGTH
    ),
    category: createBoundedStringField(
      'Category',
      EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH,
      EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH,
      { lowercase: true }
    ),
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

eventSchema.index({ dateTime: 1 });
eventSchema.index({ category: 1, dateTime: 1 });

export const Event =
  (mongoose.models.Event as EventModel | undefined) ??
  mongoose.model<IEvent, EventModel>('Event', eventSchema);
