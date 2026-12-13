import { apiRequest } from './client';
import { AuthResponse, User } from '../types/api';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
}

export const registerRequest = (payload: RegisterPayload): Promise<AuthResponse> =>
  apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    token: null,
  });

export const loginRequest = (payload: LoginPayload): Promise<AuthResponse> =>
  apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    token: null,
  });

export const getProfileRequest = async (): Promise<User> => {
  const data = await apiRequest<{ user: User }>('/auth/profile');
  return data.user;
};

export const updateProfileRequest = async (
  payload: UpdateProfilePayload
): Promise<User> => {
  const data = await apiRequest<{ user: User }>('/auth/profile', {
    method: 'PATCH',
    body: payload,
  });
  return data.user;
};
