import { NextFunction, Request, Response } from 'express';
import * as aiService from '../services/aiAssistant.service';

export async function generateAssist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await aiService.generateFollowUpAssist(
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

export async function approveAndLog(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await aiService.approveAndLogDraft(
      req.params.id,
      req.body,
      req.user!,
      req.ip
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
