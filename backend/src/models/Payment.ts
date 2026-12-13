import mongoose, { HydratedDocument, Model, Schema, Types } from 'mongoose';

export enum PaymentStatus {
  PENDING = 'pending',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum PaymentProvider {
  SANDBOX = 'sandbox',
  STRIPE = 'stripe',
  RAZORPAY = 'razorpay',
}

export interface IPayment {
  booking: Types.ObjectId;
  user: Types.ObjectId;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  transactionId: string;
  idempotencyKey?: string;
  status: PaymentStatus;
  failureReason?: string;
  paidAt?: Date | null;
  refundedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type PaymentModel = Model<IPayment>;
export type PaymentDocument = HydratedDocument<IPayment>;

const stripInternalFields = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  Reflect.deleteProperty(ret, '__v');
  return ret;
};

const paymentSchema = new Schema<IPayment, PaymentModel>(
  {
    booking: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking is required'],
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment amount cannot be negative'],
      validate: {
        validator: Number.isFinite,
        message: 'Payment amount must be a finite number',
      },
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'USD',
      minlength: [3, 'Currency must be a 3-letter ISO code'],
      maxlength: [3, 'Currency must be a 3-letter ISO code'],
    },
    provider: {
      type: String,
      enum: Object.values(PaymentProvider),
      default: PaymentProvider.SANDBOX,
    },
    transactionId: {
      type: String,
      required: [true, 'Transaction ID is required'],
      unique: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
    },
    failureReason: {
      type: String,
      trim: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripInternalFields },
    toObject: { transform: stripInternalFields },
  }
);

paymentSchema.index({ booking: 1, status: 1 });
paymentSchema.index({ user: 1, createdAt: -1 });

export const Payment =
  (mongoose.models.Payment as PaymentModel | undefined) ??
  mongoose.model<IPayment, PaymentModel>('Payment', paymentSchema);
