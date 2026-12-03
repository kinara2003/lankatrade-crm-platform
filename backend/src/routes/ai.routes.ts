import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  approveAndLogDraftSchema,
  generateAssistSchema,
} from '../validators/ai.validator';

const router = Router();

router.use(authenticate);

router.post(
  '/generate-assist',
  validate(generateAssistSchema),
  aiController.generateAssist
);

router.post(
  '/drafts/:id/approve-and-log',
  validate(approveAndLogDraftSchema),
  aiController.approveAndLog
);

export default router;
