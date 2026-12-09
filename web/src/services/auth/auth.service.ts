import { http } from '../http/http.service';
import type { LoginResponse } from './interfaces/auth.interface';

export const authService = {
  login: (username: string, password: string) => http<LoginResponse>('/auth/login', { body: { username, password }, auth: false, retryCold: true }),
};
