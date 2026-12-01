import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  Frown,
  Meh,
  ShieldCheck,
  Smile,
  Wrench,
} from 'lucide-react';
import type {
  AnalysisSource,
  ComplaintPriority,
  ComplaintStatus,
  PreventionStatus,
  SentimentTone,
} from '../types';

export function StatusTag({ status }: { status: ComplaintStatus }) {
  switch (status) {
    case 'Resolved':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          Resolved
        </span>
      );
    case 'Under Prevention':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900 whitespace-nowrap shrink-0">
          <Wrench className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
          Under Prevention
        </span>
      );
    case 'In Progress':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
          In Progress
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-orange-700" aria-hidden="true" />
          Pending
        </span>
      );
  }
}

export function PriorityTag({ priority }: { priority: ComplaintPriority }) {
  switch (priority) {
    case 'Critical':
      return (
        <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
          <AlertOctagon className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
          Critical
        </span>
      );
    case 'High':
      return (
        <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50/70 px-2 py-0.5 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
          High
        </span>
      );
    case 'Medium':
      return (
        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
          Medium
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
          Low
        </span>
      );
  }
}

export function SentimentTag({
  sentiment,
  frustrationScore,
}: {
  sentiment: SentimentTone;
  frustrationScore?: number;
}) {
  if (sentiment === 'Negative') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 whitespace-nowrap shrink-0">
        <Frown className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
        Negative{typeof frustrationScore === 'number' ? ` (${frustrationScore}%)` : ''}
      </span>
    );
  }
  if (sentiment === 'Positive') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
        <Smile className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        Positive
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
      <Meh className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
      Neutral
    </span>
  );
}

export function EscalationTag({ level }: { level: number }) {
  if (level <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
      <Flame className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
      Escalated L{level}
    </span>
  );
}

export function PreventionStatusTag({ status }: { status: PreventionStatus }) {
  switch (status) {
    case 'Verified Effective':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900 whitespace-nowrap shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          Verified Effective
        </span>
      );
    case 'Implemented':
    case 'Monitoring':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          {status}
        </span>
      );
    case 'Ineffective - Recurred':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
          <AlertOctagon className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
          Ineffective - Recurred
        </span>
      );
    case 'In Progress':
    case 'Scheduled':
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-orange-700" aria-hidden="true" />
          {status}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
          Proposed
        </span>
      );
  }
}

export function ProvenanceLabel({
  source,
}: {
  source: AnalysisSource | 'ai_proposed' | 'rule_based_proposed' | 'admin_verified';
}) {
  if (source === 'admin_verified') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        Verified Finding
      </span>
    );
  }
  if (source === 'gemini_ai' || source === 'ai_proposed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0">
        <Cpu className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
        AI Insight (Unverified)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
      <Cpu className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      Rule-Based Analysis
    </span>
  );
}
