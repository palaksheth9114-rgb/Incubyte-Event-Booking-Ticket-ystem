import { Router } from 'express';
import {
  getProfile,
  login,
  register,
  updateProfile,
} from '../controllers/authController';
import { authenticate } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidators';

const authRouter = Router();

authRouter.post('/register', validateRequest(registerSchema), register);
authRouter.post('/login', validateRequest(loginSchema), login);
authRouter.get('/profile', authenticate, getProfile);
authRouter.patch(
  '/profile',
  authenticate,
  validateRequest(updateProfileSchema),
  updateProfile
);

export default authRouter;
