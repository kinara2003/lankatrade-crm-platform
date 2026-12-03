import {
  ActivityType,
  AiDraftStatus,
  AiEngineSource,
  AiTemplateType,
  LeadStatus,
  OpportunityStage,
  Role,
  TaskStatus,
} from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  ApproveAndLogDraftBody,
  GenerateAssistBody,
} from '../validators/ai.validator';
import { recordAuditLog } from './audit.service';

const OPEN_TASK_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
];

export interface VerifiedCrmContext {
  targetType: 'LEAD' | 'OPPORTUNITY';
  targetId: string;
  companyName: string;
  contactName: string;
  contactTitle: string | null;
  productName: string | null;
  productSku: string | null;
  statusOrStage: string;
  amountLkr: number;
  ownerName: string;
  recentActivities: Array<{
    type: string;
    subject: string;
    summary: string | null;
    occurredAt: string;
  }>;
  overdueTasks: Array<{
    title: string;
    dueDate: string;
    priority: string;
  }>;
  openTasksCount: number;
  lostReason: string | null;
}

export interface GeneratedAssistOutput {
  templateType: AiTemplateType;
  engineSource: AiEngineSource;
  emailDraft: {
    subject: string;
    body: string;
  };
  interactionSummary: string[];
  suggestedNextActions: string[];
}

function formatLkrAmount(value: number): string {
  return `LKR ${value.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveTemplateType(ctx: VerifiedCrmContext): AiTemplateType {
  if (ctx.targetType === 'LEAD') {
    return AiTemplateType.QUALIFICATION_OUTREACH;
  }
  if (ctx.statusOrStage === OpportunityStage.NEGOTIATION) {
    return AiTemplateType.NEGOTIATION_CHECKIN;
  }
  return AiTemplateType.QUOTE_FOLLOW_UP;
}

/**
 * Deterministic, 100% offline template fallback engine.
 * References ONLY verified CRM facts passed inside `ctx` — never invents
 * unrecorded pricing, discounts, credit terms, or delivery commitments.
 */
export function buildDeterministicAssist(
  ctx: VerifiedCrmContext,
  tone: 'PROFESSIONAL' | 'CONCISE' | 'EXECUTIVE' = 'PROFESSIONAL'
): GeneratedAssistOutput {
  const templateType = resolveTemplateType(ctx);
  const formattedLkr = ctx.amountLkr > 0 ? formatLkrAmount(ctx.amountLkr) : null;
  const productPhrase = ctx.productName
    ? `${ctx.productName}${ctx.productSku ? ` (${ctx.productSku})` : ''}`
    : 'our LankaTrade wholesale supply options';

  // 1. Bulleted Interaction Summary (strictly from verified DB rows)
  const interactionSummary: string[] = [];
  if (ctx.recentActivities.length === 0) {
    interactionSummary.push('No customer interactions logged yet in CRM.');
  } else {
    for (const act of ctx.recentActivities.slice(0, 5)) {
      const dateStr = act.occurredAt.slice(0, 10);
      interactionSummary.push(
        `[${dateStr}] ${act.type}: ${act.subject}${act.summary ? ` — ${act.summary}` : ''}`
      );
    }
  }
  if (ctx.overdueTasks.length > 0) {
    interactionSummary.push(
      `${ctx.overdueTasks.length} overdue follow-up task(s) pending (earliest due ${ctx.overdueTasks[0].dueDate.slice(0, 10)}).`
    );
  }

  // 2. Rule-Based Suggested Next Actions
  const suggestedNextActions: string[] = [];
  if (ctx.overdueTasks.length > 0) {
    suggestedNextActions.push(
      `Complete overdue task "${ctx.overdueTasks[0].title}" (${ctx.overdueTasks[0].priority} priority, due ${ctx.overdueTasks[0].dueDate.slice(0, 10)}).`
    );
  }

  if (ctx.targetType === 'LEAD') {
    if (ctx.statusOrStage === LeadStatus.NEW && ctx.recentActivities.length === 0) {
      suggestedNextActions.push(
        `Schedule an introductory discovery call with ${ctx.contactName} at ${ctx.companyName} to verify wholesale requirements.`
      );
    } else if (ctx.statusOrStage === LeadStatus.CONTACTED) {
      suggestedNextActions.push(
        `Confirm B2B procurement scope and ${formattedLkr ? `${formattedLkr} estimated budget` : 'LKR budget'} to advance lead to QUALIFIED.`
      );
    } else if (ctx.statusOrStage === LeadStatus.QUALIFIED) {
      suggestedNextActions.push(
        'Lead is QUALIFIED — trigger "Convert to Opportunity" ($transaction) to move into active pipeline.'
      );
    } else if (ctx.statusOrStage === LeadStatus.UNQUALIFIED) {
      suggestedNextActions.push(
        'Record qualification gap notes before archiving or scheduling a future quarterly check-in.'
      );
    } else if (ctx.statusOrStage === LeadStatus.CONVERTED) {
      suggestedNextActions.push(
        'Lead is already CONVERTED — manage ongoing follow-ups directly on the linked Opportunity.'
      );
    }
  } else {
    switch (ctx.statusOrStage) {
      case OpportunityStage.QUALIFICATION:
      case OpportunityStage.PROSPECTING:
        suggestedNextActions.push(
          `Confirm technical requirements for ${productPhrase} with ${ctx.contactName} before preparing a formal LKR quote.`
        );
        break;
      case OpportunityStage.NEEDS_ANALYSIS:
        suggestedNextActions.push(
          `Validate unit quantities and delivery location for ${ctx.companyName} to advance to Proposal.`
        );
        break;
      case OpportunityStage.PROPOSAL:
      case OpportunityStage.PROPOSAL_SENT:
        suggestedNextActions.push(
          `Follow up with ${ctx.contactName} on the ${formattedLkr ?? 'LKR'} proposal and confirm decision timeline.`
        );
        break;
      case OpportunityStage.NEGOTIATION:
        suggestedNextActions.push(
          `Align final commercial terms and target close date with ${ctx.contactName} to close WON.`
        );
        break;
      case OpportunityStage.WON:
        suggestedNextActions.push(
          `Send order confirmation thank-you and coordinate handover with LankaTrade Operations.`
        );
        break;
      case OpportunityStage.LOST:
        suggestedNextActions.push(
          `Review documented lost reason (${ctx.lostReason || 'recorded in CRM'}) for sales retrospective.`
        );
        break;
    }
  }

  if (ctx.recentActivities.length > 0) {
    const lastDays = Math.floor(
      (Date.now() - new Date(ctx.recentActivities[0].occurredAt).getTime()) /
        (24 * 3600 * 1000)
    );
    if (lastDays >= 7) {
      suggestedNextActions.push(
        `Last logged touchpoint was ${lastDays} days ago — prioritize a check-in today.`
      );
    }
  }

  // 3. Tailored Email Draft (strictly grounded in verified facts)
  const greeting = `Dear ${ctx.contactName}${ctx.contactTitle ? ` (${ctx.contactTitle})` : ''},`;
  const lastTouchNote =
    ctx.recentActivities.length > 0
      ? `Following up on our recent ${ctx.recentActivities[0].type.toLowerCase()} ("${ctx.recentActivities[0].subject}"),`
      : `Thank you for connecting with LankaTrade Solutions regarding ${ctx.companyName}.`;

  let subject = `Follow-Up: ${ctx.companyName} — LankaTrade Solutions`;
  let bodyCore = '';

  if (ctx.targetType === 'LEAD') {
    subject = `LankaTrade Solutions Inquiry Follow-Up — ${ctx.companyName}`;
    bodyCore =
      tone === 'CONCISE'
        ? `${lastTouchNote} I wanted to confirm a brief 15-minute call to review your requirements for ${productPhrase}${formattedLkr ? ` (estimated scope: ${formattedLkr})` : ''}. Please let me know a convenient time this week.`
        : `${lastTouchNote}\n\nI am reaching out to confirm how LankaTrade Solutions can support ${ctx.companyName} with ${productPhrase}${formattedLkr ? ` within your noted estimate of ${formattedLkr}` : ''}. Could we schedule a brief call to review your exact quantities and timeline?`;
  } else if (ctx.statusOrStage === OpportunityStage.NEGOTIATION) {
    subject = `Next Steps: ${ctx.companyName}${formattedLkr ? ` (${formattedLkr})` : ''}`;
    bodyCore = `${lastTouchNote}\n\nWe are checking in regarding your active opportunity for ${productPhrase}${formattedLkr ? ` valued at ${formattedLkr}` : ''}. Please share any remaining questions from your team so we can finalize the next steps.`;
  } else if (ctx.statusOrStage === OpportunityStage.WON) {
    subject = `Thank You & Next Steps — ${ctx.companyName}`;
    bodyCore = `Thank you for confirming your order with LankaTrade Solutions for ${productPhrase}${formattedLkr ? ` (${formattedLkr})` : ''}. Our team is available for any coordination needed as we proceed with fulfillment.`;
  } else {
    subject = `Quotation Follow-Up: ${ctx.companyName}${formattedLkr ? ` (${formattedLkr})` : ''}`;
    bodyCore =
      tone === 'EXECUTIVE'
        ? `${lastTouchNote}\n\nI am writing to check on the status of our ${formattedLkr ? `${formattedLkr} ` : ''}proposal for ${productPhrase} for ${ctx.companyName}. Please let me know if your procurement team requires any clarifications.`
        : `${lastTouchNote}\n\nI wanted to follow up regarding ${productPhrase}${formattedLkr ? ` (current estimate: ${formattedLkr})` : ''} for ${ctx.companyName}. Would you be available for a quick call to discuss any feedback?`;
  }

  const body = `${greeting}\n\n${bodyCore}\n\nBest regards,\n${ctx.ownerName}\nLankaTrade Solutions`;

  return {
    templateType,
    engineSource: AiEngineSource.LOCAL_TEMPLATE,
    emailDraft: { subject, body },
    interactionSummary,
    suggestedNextActions,
  };
}

/**
 * Optional backend-only LLM enhancement hook.
 * Only runs when `LLM_API_KEY` is configured in backend `.env`.
 * Automatically falls back to `buildDeterministicAssist` if unconfigured or on error.
 */
async function tryOptionalBackendLlm(
  ctx: VerifiedCrmContext,
  fallback: GeneratedAssistOutput,
  tone: 'PROFESSIONAL' | 'CONCISE' | 'EXECUTIVE'
): Promise<GeneratedAssistOutput> {
  const apiKey = env.LLM_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const model = env.LLM_MODEL?.trim() || 'gpt-4o-mini';
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a B2B sales assistant for LankaTrade Solutions (currency: LKR). Refine ONLY the wording of the provided verified facts into JSON { "subject": string, "body": string }. NEVER invent new prices, discounts, stock availability, credit terms, or dates not present in the context.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              tone,
              verifiedContext: ctx,
              baselineDraft: fallback.emailDraft,
            }),
          },
        ],
      }),
    });

    clearTimeout(timeout);

    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      return fallback;
    }

    const parsed = JSON.parse(rawContent) as { subject?: string; body?: string };
    if (
      typeof parsed.subject === 'string' &&
      parsed.subject.trim().length > 2 &&
      typeof parsed.body === 'string' &&
      parsed.body.trim().length > 10
    ) {
      return {
        ...fallback,
        engineSource: AiEngineSource.LLM_BACKEND,
        emailDraft: {
          subject: parsed.subject.trim(),
          body: parsed.body.trim(),
        },
      };
    }

    return fallback;
  } catch {
    return fallback;
  }
}

async function fetchVerifiedContext(
  input: GenerateAssistBody,
  user: AuthenticatedUser
): Promise<VerifiedCrmContext> {
  const now = new Date();

  if (input.targetType === 'LEAD') {
    const lead = await prisma.lead.findUnique({
      where: { id: input.targetId },
      include: {
        owner: { select: { id: true, name: true } },
        product: { select: { name: true, sku: true } },
        activities: {
          orderBy: { occurredAt: 'desc' },
          take: 5,
          select: { type: true, subject: true, summary: true, occurredAt: true },
        },
        tasks: {
          where: { isActive: true, status: { in: OPEN_TASK_STATUSES } },
          orderBy: { dueDate: 'asc' },
          select: { title: true, dueDate: true, priority: true },
        },
      },
    });

    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    if (user.role === Role.SALES_REPRESENTATIVE && lead.ownerId !== user.id) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives can only generate AI assists for their own leads.'
      );
    }

    const overdueTasks = lead.tasks
      .filter((t) => t.dueDate.getTime() < now.getTime())
      .map((t) => ({
        title: t.title,
        dueDate: t.dueDate.toISOString(),
        priority: t.priority,
      }));

    return {
      targetType: 'LEAD',
      targetId: lead.id,
      companyName: lead.companyName,
      contactName: lead.contactName,
      contactTitle: null,
      productName: lead.product?.name ?? null,
      productSku: lead.product?.sku ?? null,
      statusOrStage: lead.status,
      amountLkr: Number(lead.estimatedValue),
      ownerName: lead.owner.name,
      recentActivities: lead.activities.map((a) => ({
        type: a.type,
        subject: a.subject,
        summary: a.summary,
        occurredAt: a.occurredAt.toISOString(),
      })),
      overdueTasks,
      openTasksCount: lead.tasks.length,
      lostReason: null,
    };
  }

  const opp = await prisma.opportunity.findUnique({
    where: { id: input.targetId },
    include: {
      company: { select: { name: true } },
      contact: { select: { fullName: true, jobTitle: true } },
      owner: { select: { id: true, name: true } },
      product: { select: { name: true, sku: true } },
      activities: {
        orderBy: { occurredAt: 'desc' },
        take: 5,
        select: { type: true, subject: true, summary: true, occurredAt: true },
      },
      tasks: {
        where: { isActive: true, status: { in: OPEN_TASK_STATUSES } },
        orderBy: { dueDate: 'asc' },
        select: { title: true, dueDate: true, priority: true },
      },
    },
  });

  if (!opp) {
    throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && opp.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only generate AI assists for their own opportunities.'
    );
  }

  const overdueTasks = opp.tasks
    .filter((t) => t.dueDate.getTime() < now.getTime())
    .map((t) => ({
      title: t.title,
      dueDate: t.dueDate.toISOString(),
      priority: t.priority,
    }));

  return {
    targetType: 'OPPORTUNITY',
    targetId: opp.id,
    companyName: opp.company.name,
    contactName: opp.contact?.fullName ?? 'Procurement Team',
    contactTitle: opp.contact?.jobTitle ?? null,
    productName: opp.product?.name ?? null,
    productSku: opp.product?.sku ?? null,
    statusOrStage: opp.stage,
    amountLkr: Number(opp.dealValue ?? opp.estimatedValue),
    ownerName: opp.owner.name,
    recentActivities: opp.activities.map((a) => ({
      type: a.type,
      subject: a.subject,
      summary: a.summary,
      occurredAt: a.occurredAt.toISOString(),
    })),
    overdueTasks,
    openTasksCount: opp.tasks.length,
    lostReason: opp.lostReason,
  };
}

export async function generateFollowUpAssist(
  input: GenerateAssistBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const verifiedContext = await fetchVerifiedContext(input, user);
  const deterministic = buildDeterministicAssist(verifiedContext, input.tone);
  const result = await tryOptionalBackendLlm(
    verifiedContext,
    deterministic,
    input.tone
  );

  // Persist draft in PENDING_APPROVAL (mandatory human review before sending/logging)
  const savedDraft = await prisma.$transaction(async (tx) => {
    const draft = await tx.aiDraft.create({
      data: {
        templateType: result.templateType,
        engineSource: result.engineSource,
        status: AiDraftStatus.PENDING_APPROVAL,
        subject: result.emailDraft.subject,
        body: result.emailDraft.body,
        createdById: user.id,
        leadId: input.targetType === 'LEAD' ? input.targetId : null,
        opportunityId: input.targetType === 'OPPORTUNITY' ? input.targetId : null,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'AI_DRAFT_GENERATED',
        entityType: 'AI_DRAFT',
        entityId: draft.id,
        newState: {
          targetType: input.targetType,
          targetId: input.targetId,
          engineSource: result.engineSource,
          status: AiDraftStatus.PENDING_APPROVAL,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return draft;
  });

  return {
    draftId: savedDraft.id,
    status: savedDraft.status,
    engineSource: savedDraft.engineSource,
    templateType: savedDraft.templateType,
    verifiedContext,
    emailDraft: {
      subject: savedDraft.subject,
      body: savedDraft.body,
    },
    interactionSummary: result.interactionSummary,
    suggestedNextActions: result.suggestedNextActions,
  };
}

export async function approveAndLogDraft(
  draftId: string,
  input: ApproveAndLogDraftBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const draft = await prisma.aiDraft.findUnique({
    where: { id: draftId },
    include: {
      lead: { select: { id: true, ownerId: true, convertedCompanyId: true } },
      opportunity: { select: { id: true, ownerId: true, companyId: true } },
    },
  });

  if (!draft) {
    throw new AppError(404, 'NOT_FOUND', 'AI draft not found.');
  }

  const entityOwnerId = draft.lead?.ownerId ?? draft.opportunity?.ownerId ?? draft.createdById;
  if (user.role === Role.SALES_REPRESENTATIVE && entityOwnerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only approve drafts for their own leads or opportunities.'
    );
  }

  if (draft.status !== AiDraftStatus.PENDING_APPROVAL) {
    throw new AppError(
      409,
      'DRAFT_ALREADY_PROCESSED',
      `Draft is already in ${draft.status} status.`
    );
  }

  return prisma.$transaction(async (tx) => {
    const approvedAt = new Date();
    const updatedDraft = await tx.aiDraft.update({
      where: { id: draftId },
      data: {
        subject: input.subject,
        body: input.body,
        status: AiDraftStatus.APPROVED,
        approvedById: user.id,
        approvedAt,
      },
    });

    const activity = await tx.activity.create({
      data: {
        type: ActivityType.FOLLOW_UP,
        subject: `[Approved AI Follow-Up] ${input.subject}`,
        summary: input.body,
        occurredAt: approvedAt,
        userId: user.id,
        leadId: draft.leadId,
        opportunityId: draft.opportunityId,
        companyId:
          draft.opportunity?.companyId ?? draft.lead?.convertedCompanyId ?? null,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'AI_DRAFT_APPROVED',
        entityType: 'AI_DRAFT',
        entityId: draftId,
        previousState: { status: AiDraftStatus.PENDING_APPROVAL },
        newState: {
          status: AiDraftStatus.APPROVED,
          approvedById: user.id,
          approvedAt,
          loggedActivityId: activity.id,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return {
      draft: updatedDraft,
      activity,
    };
  });
}
