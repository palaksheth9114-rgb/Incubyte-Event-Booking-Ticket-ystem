import mongoose, { HydratedDocument, Model, Schema } from 'mongoose';
import { comparePassword, hashPassword } from '../utils/password';

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

export const USER_CONSTRAINTS = {
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 100,
  PASSWORD_MIN_LENGTH: 8,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
}

type UserModel = Model<IUser, Record<string, never>, IUserMethods>;
export type UserDocument = HydratedDocument<IUser, IUserMethods>;

const HIDDEN_SERIALIZED_FIELDS = ['password', '__v'] as const;

const sanitizeSerializedUser = (
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> => {
  for (const field of HIDDEN_SERIALIZED_FIELDS) {
    Reflect.deleteProperty(ret, field);
  }
  return ret;
};

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [
        USER_CONSTRAINTS.NAME_MIN_LENGTH,
        `Name must be at least ${USER_CONSTRAINTS.NAME_MIN_LENGTH} characters long`,
      ],
      maxlength: [
        USER_CONSTRAINTS.NAME_MAX_LENGTH,
        `Name must be at most ${USER_CONSTRAINTS.NAME_MAX_LENGTH} characters long`,
      ],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [USER_CONSTRAINTS.EMAIL_REGEX, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [
        USER_CONSTRAINTS.PASSWORD_MIN_LENGTH,
        `Password must be at least ${USER_CONSTRAINTS.PASSWORD_MIN_LENGTH} characters long`,
      ],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.USER,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: sanitizeSerializedUser },
    toObject: { transform: sanitizeSerializedUser },
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await hashPassword(this.password);
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) {
    return false;
  }

  return comparePassword(candidatePassword, this.password);
};

export const User =
  (mongoose.models.User as UserModel | undefined) ??
  mongoose.model<IUser, UserModel>('User', userSchema);
