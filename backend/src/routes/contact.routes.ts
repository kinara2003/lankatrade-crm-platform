import { Role } from '@prisma/client';
import { Router } from 'express';
import * as contactController from '../controllers/contact.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  contactIdParamSchema,
  createContactSchema,
  listContactsSchema,
  updateContactSchema,
} from '../validators/contact.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listContactsSchema), contactController.list);
router.post('/', validate(createContactSchema), contactController.create);
router.patch('/:id', validate(updateContactSchema), contactController.update);
router.patch(
  '/:id/deactivate',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(contactIdParamSchema),
  contactController.deactivate
);

export default router;
