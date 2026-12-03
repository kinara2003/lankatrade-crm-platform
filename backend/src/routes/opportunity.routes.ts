import { Role } from '@prisma/client';
import { Router } from 'express';
import * as opportunityController from '../controllers/opportunity.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createOpportunitySchema,
  listOpportunitiesSchema,
  opportunityIdParamSchema,
  updateOpportunitySchema,
} from '../validators/opportunity.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listOpportunitiesSchema), opportunityController.list);
router.get(
  '/:id',
  validate(opportunityIdParamSchema),
  opportunityController.getById
);
router.post('/', validate(createOpportunitySchema), opportunityController.create);
router.patch(
  '/:id',
  validate(updateOpportunitySchema),
  opportunityController.update
);
router.patch(
  '/:id/deactivate',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(opportunityIdParamSchema),
  opportunityController.deactivate
);

export default router;
