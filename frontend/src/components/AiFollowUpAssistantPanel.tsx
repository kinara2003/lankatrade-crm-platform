import { useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ListChecks,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatLkr } from '../lib/formatters';

interface AiAssistResult {
  draftId: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'SENT' | 'REJECTED';
  engineSource: 'LOCAL_TEMPLATE' | 'LLM_BACKEND';
  verifiedContext: {
    companyName: string;
    contactName: string;
    statusOrStage: string;
    amountLkr: number;
    overdueTasks: Array<{ title: string; dueDate: string; priority: string }>;
  };
  emailDraft: {
    subject: string;
    body: string;
  };
  interactionSummary: string[];
  suggestedNextActions: string[];
}

interface AiFollowUpAssistantPanelProps {
  targetType: 'LEAD' | 'OPPORTUNITY';
  targetId: string;
  onApproved?: () => void;
}

export function AiFollowUpAssistantPanel({
  targetType,
  targetId,
  onApproved,
}: AiFollowUpAssistantPanelProps) {
  const [tone, setTone] = useState<'PROFESSIONAL' | 'CONCISE' | 'EXECUTIVE'>(
    'PROFESSIONAL'
  );
  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assist, setAssist] = useState<AiAssistResult | null>(null);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [approvedNotice, setApprovedNotice] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setApprovedNotice(null);
    setCopied(false);

    try {
      const res = await apiRequest<AiAssistResult>('/ai/generate-assist', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, tone }),
      });
      setAssist(res.data);
      setDraftSubject(res.data.emailDraft.subject);
      setDraftBody(res.data.emailDraft.body);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to generate AI follow-up assist.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    const fullText = `Subject: ${draftSubject}\n\n${draftBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard permission denied — please copy text manually.');
    }
  };

  const handleApproveAndLog = async () => {
    if (!assist) return;
    setApproving(true);
    setError(null);
    try {
      await apiRequest(`/ai/drafts/${assist.draftId}/approve-and-log`, {
        method: 'POST',
        body: JSON.stringify({
          subject: draftSubject.trim(),
          body: draftBody.trim(),
        }),
      });
      setAssist({ ...assist, status: 'APPROVED' });
      setApprovedNotice(
        'Draft approved by human review and logged as a FOLLOW_UP activity (never auto-sent).'
      );
      if (onApproved) onApproved();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to approve draft.'
      );
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-blue-900 text-white flex items-center justify-center">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              AI Follow-Up Assistant
            </h4>
            <p className="text-[11px] text-slate-500">
              Grounded in verified CRM records • Human review required
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Draft tone"
            value={tone}
            onChange={(e) =>
              setTone(e.target.value as 'PROFESSIONAL' | 'CONCISE' | 'EXECUTIVE')
            }
            className="h-8 px-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            <option value="PROFESSIONAL">Professional</option>
            <option value="CONCISE">Concise</option>
            <option value="EXECUTIVE">Executive</option>
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{generating ? 'Generating...' : 'Generate Assist'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {approvedNotice && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{approvedNotice}</span>
        </div>
      )}

      {assist && (
        <div className="space-y-4">
          {/* Engine & Verified Facts Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-white border border-slate-200 text-slate-700">
              <ShieldCheck className="h-3 w-3 text-emerald-700" />
              {assist.engineSource === 'LOCAL_TEMPLATE'
                ? 'Deterministic Local Template Engine (Offline)'
                : 'Backend LLM Enhanced'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-semibold border ${
                assist.status === 'APPROVED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {assist.status}
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <strong>Contact:</strong> {assist.verifiedContext.contactName}
            </span>
            <span>
              <strong>Stage/Status:</strong> {assist.verifiedContext.statusOrStage}
            </span>
            <span>
              <strong>Verified Amount:</strong>{' '}
              {formatLkr(assist.verifiedContext.amountLkr)}
            </span>
          </div>

          {/* Interaction Summary */}
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Recent Interaction Summary
            </p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
              {assist.interactionSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          {/* Suggested Next Actions */}
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              <ListChecks className="h-3.5 w-3.5 text-blue-900" />
              <span>Suggested Next Actions</span>
            </p>
            <ul className="space-y-1 text-xs text-slate-700">
              {assist.suggestedNextActions.map((action, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-blue-900 font-bold">•</span>
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Editable Email Draft */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Editable Follow-Up Email Draft (Human Review Required)
            </label>
            <input
              type="text"
              value={draftSubject}
              disabled={assist.status === 'APPROVED'}
              onChange={(e) => setDraftSubject(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
            <textarea
              rows={7}
              value={draftBody}
              disabled={assist.status === 'APPROVED'}
              onChange={(e) => setDraftBody(e.target.value)}
              className="w-full p-2.5 text-xs rounded-lg border border-slate-300 font-sans leading-relaxed disabled:bg-slate-50"
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    <span>Copy Draft</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={approving || assist.status === 'APPROVED'}
                onClick={() => void handleApproveAndLog()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {assist.status === 'APPROVED'
                    ? 'Approved & Logged'
                    : approving
                      ? 'Approving...'
                      : 'Approve & Log Follow-Up Activity'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
