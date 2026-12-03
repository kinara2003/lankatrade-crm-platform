import { NextFunction, Request, Response } from 'express';
import * as companyService from '../services/company.service';
import { ListCompaniesQuery } from '../validators/company.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await companyService.listCompanies(
      req.query as unknown as ListCompaniesQuery,
      req.user!
    );
    res.status(200).json({
      success: true,
      data: {
        items: result.items,
        industries: result.industries,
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
    const company = await companyService.getCompanyById(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      data: company,
    });
  } catch (err) {
    next(err);
  }
}

export async function getHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const history = await companyService.getCompanyHistory(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      data: history,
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
    const created = await companyService.createCompany(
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
    const updated = await companyService.updateCompany(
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
    const updated = await companyService.deactivateCompany(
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
