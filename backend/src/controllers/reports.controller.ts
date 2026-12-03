import { NextFunction, Request, Response } from 'express';
import * as reportsService from '../services/reports.service';
import {
  AuditLogQuery,
  EmployeeActivityReportQuery,
  LeadReportQuery,
  OpportunityReportQuery,
  OverdueTaskReportQuery,
} from '../validators/analytics.validator';

function sendCsvResponse(res: Response, filename: string, csv: string): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}

export async function leadReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as LeadReportQuery;
    const result = await reportsService.getLeadReport(query, req.user!);
    if (query.format === 'csv' && typeof result === 'string') {
      sendCsvResponse(res, 'lankatrade-lead-report.csv', result);
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function opportunityReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as OpportunityReportQuery;
    const result = await reportsService.getOpportunityReport(query, req.user!);
    if (query.format === 'csv' && typeof result === 'string') {
      sendCsvResponse(res, 'lankatrade-opportunity-report.csv', result);
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function employeeActivityReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as EmployeeActivityReportQuery;
    const result = await reportsService.getEmployeeActivityReport(query, req.user!);
    if (query.format === 'csv' && typeof result === 'string') {
      sendCsvResponse(res, 'lankatrade-employee-activity-report.csv', result);
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function overdueTaskReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as OverdueTaskReportQuery;
    const result = await reportsService.getOverdueTaskReport(query, req.user!);
    if (query.format === 'csv' && typeof result === 'string') {
      sendCsvResponse(res, 'lankatrade-overdue-tasks-report.csv', result);
      return;
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function auditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as AuditLogQuery;
    const result = await reportsService.getAuditLogsReport(query);
    if (query.format === 'csv' && typeof result === 'string') {
      sendCsvResponse(res, 'lankatrade-audit-logs.csv', result);
      return;
    }
    const paged = result as {
      items: unknown[];
      actions: string[];
      entityTypes: string[];
      meta: { page: number; limit: number; total: number; totalPages: number };
    };
    res.status(200).json({
      success: true,
      data: {
        items: paged.items,
        actions: paged.actions,
        entityTypes: paged.entityTypes,
      },
      meta: paged.meta,
    });
  } catch (err) {
    next(err);
  }
}
