import { Role } from '@prisma/client';
import { Router } from 'express';
import * as companyController from '../controllers/company.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  companyIdParamSchema,
  createCompanySchema,
  listCompaniesSchema,
  updateCompanySchema,
} from '../validators/company.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listCompaniesSchema), companyController.list);
router.get('/:id', validate(companyIdParamSchema), companyController.getById);
router.get(
  '/:id/history',
  validate(companyIdParamSchema),
  companyController.getHistory
);
router.post('/', validate(createCompanySchema), companyController.create);
router.patch('/:id', validate(updateCompanySchema), companyController.update);
router.patch(
  '/:id/deactivate',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(companyIdParamSchema),
  companyController.deactivate
);

export default router;
