import { NextFunction, Request, Response } from 'express';
import * as opportunityService from '../services/opportunity.service';
import { ListOpportunitiesQuery } from '../validators/opportunity.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await opportunityService.listOpportunities(
      req.query as unknown as ListOpportunitiesQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: {
        items: result.items,
        stageSummaries: result.stageSummaries,
        totals: result.totals,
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
    const opp = await opportunityService.getOpportunityById(
      req.params.id,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: opp,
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
    const created = await opportunityService.createOpportunity(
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

export async function update(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await opportunityService.updateOpportunity(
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
    const updated = await opportunityService.deactivateOpportunity(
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
