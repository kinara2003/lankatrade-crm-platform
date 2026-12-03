import { NextFunction, Request, Response } from 'express';
import * as leadService from '../services/lead.service';
import { ListLeadsQuery } from '../validators/lead.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await leadService.listLeads(
      req.query as unknown as ListLeadsQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: {
        items: result.items,
        statusCounts: result.statusCounts,
        sources: result.sources,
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
    const lead = await leadService.getLeadById(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      data: lead,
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
    const created = await leadService.createLead(req.body, req.user!, req.ip);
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
    const updated = await leadService.updateLead(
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

export async function convert(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await leadService.convertLead(
      req.params.id,
      req.body,
      req.user!,
      req.ip
    );
    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function addActivity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const activity = await leadService.addLeadActivity(
      req.params.id,
      req.body,
      req.user!
    );
    res.status(201).json({
      success: true,
      data: activity,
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
    const updated = await leadService.deactivateLead(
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
