import { NextFunction, Request, Response } from 'express';
import * as activityService from '../services/activity.service';
import { ListActivitiesQuery } from '../validators/activity.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await activityService.listActivities(
      req.query as unknown as ListActivitiesQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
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
    const created = await activityService.createActivity(
      req.body,
      req.user!,
      req.ip
    );
    res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}
