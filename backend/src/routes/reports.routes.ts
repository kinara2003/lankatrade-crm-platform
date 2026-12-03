import { Router } from 'express';
import * as reportsController from '../controllers/reports.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  employeeActivityReportSchema,
  leadReportSchema,
  opportunityReportSchema,
  overdueTaskReportSchema,
} from '../validators/analytics.validator';

const router = Router();

router.use(authenticate);

router.get('/leads', validate(leadReportSchema), reportsController.leadReport);
router.get(
  '/opportunities',
  validate(opportunityReportSchema),
  reportsController.opportunityReport
);
router.get(
  '/employee-activity',
  validate(employeeActivityReportSchema),
  reportsController.employeeActivityReport
);
router.get(
  '/overdue-tasks',
  validate(overdueTaskReportSchema),
  reportsController.overdueTaskReport
);

export default router;
