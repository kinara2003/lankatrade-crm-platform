import { Role } from '@prisma/client';
import { Router } from 'express';
import * as leadController from '../controllers/lead.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  convertLeadSchema,
  createLeadActivitySchema,
  createLeadSchema,
  leadIdParamSchema,
  listLeadsSchema,
  updateLeadSchema,
} from '../validators/lead.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listLeadsSchema), leadController.list);
router.get('/:id', validate(leadIdParamSchema), leadController.getById);
router.post('/', validate(createLeadSchema), leadController.create);
router.patch('/:id', validate(updateLeadSchema), leadController.update);
router.post('/:id/convert', validate(convertLeadSchema), leadController.convert);
router.post(
  '/:id/activities',
  validate(createLeadActivitySchema),
  leadController.addActivity
);
router.patch(
  '/:id/deactivate',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(leadIdParamSchema),
  leadController.deactivate
);

export default router;
