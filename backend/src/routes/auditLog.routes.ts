import { Role } from '@prisma/client';
import { Router } from 'express';
import * as reportsController from '../controllers/reports.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { auditLogQuerySchema } from '../validators/analytics.validator';

const router = Router();

router.use(authenticate);
router.use(authorize(Role.ADMIN));

router.get('/', validate(auditLogQuerySchema), reportsController.auditLogs);

export default router;
