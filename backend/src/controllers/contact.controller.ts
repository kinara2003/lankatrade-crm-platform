import { NextFunction, Request, Response } from 'express';
import * as contactService from '../services/contact.service';
import { ListContactsQuery } from '../validators/contact.validator';

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await contactService.listContacts(
      req.query as unknown as ListContactsQuery,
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
    const created = await contactService.createContact(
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
    const updated = await contactService.updateContact(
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
    const updated = await contactService.deactivateContact(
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
