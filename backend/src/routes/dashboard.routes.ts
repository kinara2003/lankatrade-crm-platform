import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { dashboardMetricsSchema } from '../validators/analytics.validator';

const router = Router();

router.use(authenticate);

router.get(
  '/metrics',
  validate(dashboardMetricsSchema),
  dashboardController.getMetrics
);

export default router;
