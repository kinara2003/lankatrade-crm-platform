import { Router } from 'express';
import * as activityController from '../controllers/activity.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createActivitySchema,
  listActivitiesSchema,
} from '../validators/activity.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listActivitiesSchema), activityController.list);
router.post('/', validate(createActivitySchema), activityController.create);

export default router;
