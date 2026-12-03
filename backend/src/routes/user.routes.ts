import { Role } from '@prisma/client';
import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createUserSchema,
  listUsersSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from '../validators/user.validator';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(listUsersSchema),
  userController.list
);

router.post(
  '/',
  authorize(Role.ADMIN),
  validate(createUserSchema),
  userController.create
);

router.patch(
  '/:id',
  authorize(Role.ADMIN),
  validate(updateUserSchema),
  userController.update
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN),
  validate(updateUserStatusSchema),
  userController.updateStatus
);

export default router;
