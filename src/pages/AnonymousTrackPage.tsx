import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  Languages,
  Lock,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import type { Complaint, PreSubmitAnalysis, SupportedLanguage } from '../types';
import type { AppRoute } from '../components/LayoutShell';
import {
  EscalationTag,
  ImmediateAttentionTag,
  PriorityTag,
  ProvenanceLabel,
  SentimentTag,
  StatusTag,
} from '../components/StatusIndicators';
import { prepareAttachmentUpload, type PreparedAttachment } from '../utils/fileUtils';

const CATEGORIES = [
  'Auto-Detect',
  'Infrastructure',
  'Technical Issues',
  'Administration',
  'Transport',
  'Security',
  'Other',
];

const DEPARTMENTS = [
  'Auto-Assign',
  'Facilities & Engineering',
  'IT & Network Systems',
  'Campus & Fleet Transit',
  'Administration & Records',
  'Physical Security',
];

const LABELS = {
  en: {
    backHome: 'Back to Home',
    title: 'Confidential Grievance Intake & Tracking',
    subtitle:
      'Submit sensitive complaints without exposing personal identity or track an existing confidential reference securely.',
    tabTrack: 'Track Reference ID',
    tabSubmit: 'Submit Anonymously',
    refLabel: 'Complaint Reference ID',
    codeLabel: 'Confidential Access Code',
    trackBtn: 'Verify & Track Status',
    demoBtn: 'Try Confidential Demo (GRV-2026-0120)',
    compTitle: 'Complaint Title',
    compDesc: 'Detailed Description',
    compCat: 'Category',
    compDept: 'Target Department',
    compLoc: 'Location / Zone',
    compDate: 'Incident Date',
    compPrio: 'Priority',
    submitBtn: 'Submit Confidential Grievance',
  },
  hi: {
    backHome: 'होम पेज पर लौटें',
    title: 'गोपनीय शिकायत पंजीकरण एवं ट्रैकिंग',
    subtitle:
      'अपनी पहचान उजागर किए बिना गोपनीय शिकायत दर्ज करें या संदर्भ आईडी और एक्सेस कोड से स्थिति जांचें।',
    tabTrack: 'संदर्भ आईडी ट्रैक करें',
    tabSubmit: 'गोपनीय शिकायत दर्ज करें',
    refLabel: 'शिकायत संदर्भ आईडी (Reference ID)',
    codeLabel: 'गोपनीय एक्सेस कोड',
    trackBtn: 'स्थिति जांचें',
    demoBtn: 'डेमो गोपनीय रिकॉर्ड देखें (GRV-2026-0120)',
    compTitle: 'शिकायत का शीर्षक',
    compDesc: 'विस्तृत विवरण',
    compCat: 'श्रेणी',
    compDept: 'संबंधित विभाग',
    compLoc: 'स्थान / क्षेत्र',
    compDate: 'घटना की तिथि',
    compPrio: 'प्राथमिकता',
    submitBtn: 'गोपनीय शिकायत सबमिट करें',
  },
};

export function AnonymousTrackPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const [tab, setTab] = useState<'track' | 'submit'>('track');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const t = LABELS[language];

  // Track state
  const [refId, setRefId] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackedComplaint, setTrackedComplaint] = useState<Complaint | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  // Feedback & reopen state for tracked resolved complaint
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Anonymous submit state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Auto-Detect');
  const [department, setDepartment] = useState('Auto-Assign');
  const [location, setLocation] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState('Auto-Prioritize');
  const [attachment, setAttachment] = useState<PreparedAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    complaint: Complaint;
    analysis: PreSubmitAnalysis;
    confidentialAccessCode?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  async function lookupConfidential(targetId: string, targetCode: string) {
    setTrackError(null);
    setTracking(true);
    try {
      const res = await fetch('/api/complaints/track-anonymous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaintId: targetId, accessCode: targetCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not verify confidential access.');
      setTrackedComplaint(data.complaint as Complaint);
    } catch (err) {
      setTrackedComplaint(null);
      setTrackError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setTracking(false);
    }
  }

  async function handleTrackSubmit(e: React.FormEvent) {
    e.preventDefault();
    await lookupConfidential(refId, accessCode);
  }

  async function handleAnonymousFeedback() {
    if (!trackedComplaint) return;
    setActionBusy(true);
    setTrackError(null);
    try {
      const res = await fetch('/api/complaints/track-anonymous/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complaintId: trackedComplaint.id,
          accessCode,
          rating,
          comment: feedbackComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save feedback.');
      setTrackedComplaint(data.complaint as Complaint);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Could not save feedback.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAnonymousReopen() {
    if (!trackedComplaint) return;
    setActionBusy(true);
    setTrackError(null);
    try {
      const res = await fetch('/api/complaints/track-anonymous/reopen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complaintId: trackedComplaint.id,
          accessCode,
          reason: reopenReason || 'Issue recurred after resolution.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reopen complaint.');
      setTrackedComplaint(data.complaint as Complaint);
      setShowReopenBox(false);
      setReopenReason('');
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Failed to reopen.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(undefined);
      return;
    }
    setSubmitError(null);
    try {
      const prepared = await prepareAttachmentUpload(file);
      setAttachment(prepared);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Invalid file.');
    }
  }

  async function handleAnonymousSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/complaints/anonymous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          department,
          location,
          incidentDate,
          priority,
          language,
          attachment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      setReceipt(data);
      if (data.confidentialAccessCode) {
        setRefId(data.complaint.id);
        setAccessCode(data.confidentialAccessCode);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not submit confidential grievance.');
    } finally {
      setSubmitting(false);
    }
  }

  function copyCredentials() {
    if (!receipt?.confidentialAccessCode) return;
    navigator.clipboard?.writeText(
      `Reference ID: ${receipt.complaint.id} | Access Code: ${receipt.confidentialAccessCode}`
    );
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-4xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {t.backHome}
          </button>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white p-1 text-xs">
              <Languages className="ml-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded px-2 py-1 font-medium ${
                  language === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded px-2 py-1 font-medium ${
                  language === 'hi' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                हिन्दी
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              Portal Sign In
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-slate-900">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <h1 className="font-display text-lg font-bold text-slate-950">{t.title}</h1>
              </div>
              <p className="mt-1 text-xs text-slate-600">{t.subtitle}</p>
            </div>

            <div className="inline-flex rounded-md bg-slate-100 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setTab('track')}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  tab === 'track' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t.tabTrack}
              </button>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  tab === 'submit' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t.tabSubmit}
              </button>
            </div>
          </div>

          {tab === 'track' ? (
            <div className="mt-6 space-y-6">
              <form onSubmit={handleTrackSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label htmlFor="anon-ref" className="block text-xs font-medium text-slate-700">
                    {t.refLabel}
                  </label>
                  <input
                    id="anon-ref"
                    type="text"
                    required
                    value={refId}
                    onChange={(e) => setRefId(e.target.value)}
                    placeholder="GRV-2026-0120"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="anon-code" className="block text-xs font-medium text-slate-700">
                    {t.codeLabel}
                  </label>
                  <input
                    id="anon-code"
                    type="text"
                    required
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value)}
                    placeholder="CONF-2026-ANON"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="flex items-end sm:col-span-3">
                  <button
                    type="submit"
                    disabled={tracking}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    {tracking ? 'Verifying…' : t.trackBtn}
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <span className="text-slate-600">
                  Demo Confidential Record: <span className="font-mono font-semibold">GRV-2026-0120</span> · Code:{' '}
                  <span className="font-mono font-semibold">CONF-2026-ANON</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRefId('GRV-2026-0120');
                    setAccessCode('CONF-2026-ANON');
                    lookupConfidential('GRV-2026-0120', 'CONF-2026-ANON');
                  }}
                  className="font-semibold text-slate-900 hover:underline whitespace-nowrap"
                >
                  {t.demoBtn}
                </button>
              </div>

              {trackError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                  {trackError}
                </div>
              )}

              {trackedComplaint && (
                <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-950">
                          {trackedComplaint.id}
                        </span>
                        <span>·</span>
                        <span>Confidential Protected Identity</span>
                        <span>·</span>
                        <span>{trackedComplaint.department}</span>
                        <span>·</span>
                        <span>{trackedComplaint.location}</span>
                      </div>
                      <h2 className="mt-1.5 font-display text-base font-bold text-slate-950">
                        {trackedComplaint.title}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityTag priority={trackedComplaint.priority} />
                      <StatusTag status={trackedComplaint.status} />
                      {trackedComplaint.isEscalated && <EscalationTag />}
                      {trackedComplaint.requiresImmediateAttention && <ImmediateAttentionTag />}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-700">
                    {trackedComplaint.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white p-3.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">Root Cause & Pattern Link</p>
                      <p className="mt-1 text-slate-600">
                        {trackedComplaint.verifiedRootCause ||
                          trackedComplaint.aiRootCauseHypothesis}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <ProvenanceLabel source={trackedComplaint.analysisSource} />
                      <SentimentTag sentiment={trackedComplaint.sentimentAnalysis} />
                    </div>
                  </div>

                  {trackedComplaint.resolutionNotes && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                      <span className="font-semibold">Resolution Update: </span>
                      {trackedComplaint.resolutionNotes}
                    </div>
                  )}

                  {trackedComplaint.status === 'Resolved' && (
                    <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
                      {!trackedComplaint.feedback ? (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-700">Rate Resolution:</span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => setRating(s)}
                                  className="p-0.5"
                                  aria-label={`Rate ${s}`}
                                >
                                  <Star
                                    className={`h-4 w-4 ${
                                      s <= rating
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex flex-1 items-center gap-2 sm:max-w-md">
                            <input
                              type="text"
                              value={feedbackComment}
                              onChange={(e) => setFeedbackComment(e.target.value)}
                              placeholder="Confirm if issue stayed resolved..."
                              className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={handleAnonymousFeedback}
                              className="rounded bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              Submit Rating
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="font-medium text-emerald-800">
                          Feedback recorded: {trackedComplaint.feedback.rating}/5{' '}
                          {trackedComplaint.feedback.comment &&
                            `— “${trackedComplaint.feedback.comment}”`}
                        </p>
                      )}

                      <div>
                        {!showReopenBox ? (
                          <button
                            type="button"
                            onClick={() => setShowReopenBox(true)}
                            className="inline-flex items-center gap-1.5 font-medium text-red-700 hover:underline"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Issue not fixed? Reopen Confidential Grievance
                          </button>
                        ) : (
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={reopenReason}
                              onChange={(e) => setReopenReason(e.target.value)}
                              placeholder="Explain why the issue needs reopening..."
                              className="flex-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={handleAnonymousReopen}
                              className="rounded bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              Confirm Reopen & Escalate
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : receipt ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-500">
                      Confidential Reference · {receipt.complaint.id}
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-slate-950">
                      {receipt.complaint.title}
                    </h2>
                  </div>
                </div>
                <StatusTag status={receipt.complaint.status} />
              </div>

              {receipt.confidentialAccessCode && (
                <div className="rounded-md border border-slate-900 bg-slate-950 p-4 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-300">
                        Save Your One-Time Confidential Tracking Credentials
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold">
                        ID: {receipt.complaint.id} · Code: {receipt.confidentialAccessCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={copyCredentials}
                      className="inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-slate-200"
                    >
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedCode ? 'Copied' : 'Copy Credentials'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <PriorityTag priority={receipt.complaint.priority} />
                <SentimentTag sentiment={receipt.complaint.sentimentAnalysis} />
                <ProvenanceLabel source={receipt.complaint.analysisSource} />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTab('track');
                    lookupConfidential(
                      receipt.complaint.id,
                      receipt.confidentialAccessCode || accessCode
                    );
                  }}
                  className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Track This Grievance Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setTitle('');
                    setDescription('');
                    setLocation('');
                    setAttachment(undefined);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Submit Another Confidential Report
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAnonymousSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="anon-title" className="block text-xs font-medium text-slate-700">
                  {t.compTitle}
                </label>
                <input
                  id="anon-title"
                  type="text"
                  required
                  minLength={5}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    language === 'hi'
                      ? 'जैसे: उत्तरी विंग में सुरक्षा लाइट खराब है'
                      : 'e.g. Unreported safety hazard in basement loading bay'
                  }
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="anon-desc" className="block text-xs font-medium text-slate-700">
                  {t.compDesc}
                </label>
                <textarea
                  id="anon-desc"
                  required
                  minLength={15}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    language === 'hi'
                      ? 'समस्या का विवरण, स्थान और प्रभाव लिखें...'
                      : 'Describe the issue, affected people, and frequency without including your name...'
                  }
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">{t.compCat}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">{t.compDept}</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">{t.compLoc}</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Zone / Wing"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">{t.compDate}</label>
                  <input
                    type="date"
                    required
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">{t.compPrio}</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Auto-Prioritize">Auto-Prioritize</option>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mt-1 flex cursor-pointer items-center justify-between rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 hover:border-slate-400">
                  <span className="inline-flex items-center gap-2">
                    <FileUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    {attachment
                      ? `${attachment.name} (${Math.max(1, Math.round(attachment.size / 1024))} KB${
                          attachment.compressed ? ', compressed' : ''
                        })`
                      : 'Attach image/PDF evidence (auto-compressed, max 2 MB)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                  <span className="font-medium text-slate-900">Browse</span>
                </label>
              </div>

              {submitError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
                  {submitError}
                </div>
              )}

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Submitting Confidentially…' : t.submitBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
