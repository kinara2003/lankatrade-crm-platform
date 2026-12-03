import { NextFunction, Request, Response } from 'express';
import * as taskService from '../services/task.service';
import { ListTasksQuery } from '../validators/task.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await taskService.listTasks(
      req.query as unknown as ListTasksQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: {
        items: result.items,
        summary: result.summary,
      },
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await taskService.getTaskById(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (err) {
    next(err);
  }
}

export async function create(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const created = await taskService.createTask(req.body, req.user!, req.ip);
    res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

export async function update(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await taskService.updateTask(
      req.params.id,
      req.body,
      req.user!,
      req.ip
    );
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function deactivate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await taskService.deactivateTask(
      req.params.id,
      req.user!,
      req.ip
    );
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}
