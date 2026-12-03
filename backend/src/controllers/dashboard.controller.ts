import { NextFunction, Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { DashboardMetricsQuery } from '../validators/analytics.validator';

export async function getMetrics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const metrics = await dashboardService.getDashboardMetrics(
      req.query as unknown as DashboardMetricsQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: metrics,
    });
  } catch (err) {
    next(err);
  }
}
