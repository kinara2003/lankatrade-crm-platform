import { Role } from '@prisma/client';
import { Router } from 'express';
import * as taskController from '../controllers/task.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createTaskSchema,
  listTasksSchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../validators/task.validator';

const router = Router();

router.use(authenticate);

router.get('/', validate(listTasksSchema), taskController.list);
router.get('/:id', validate(taskIdParamSchema), taskController.getById);
router.post('/', validate(createTaskSchema), taskController.create);
router.patch('/:id', validate(updateTaskSchema), taskController.update);
router.patch(
  '/:id/deactivate',
  authorize(Role.ADMIN, Role.SALES_MANAGER),
  validate(taskIdParamSchema),
  taskController.deactivate
);

export default router;
