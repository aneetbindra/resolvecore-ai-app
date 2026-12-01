import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Cpu,
  FileUp,
  GitBranch,
  Globe,
  Lock,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Complaint, ComplaintLanguage, PreSubmitAnalysis } from '../types';
import {
  PriorityTag,
  ProvenanceLabel,
  SentimentTag,
  StatusTag,
} from '../components/StatusIndicators';
import { prepareAttachmentUpload, type PreparedAttachment } from '../utils/fileCompression';
import type { AppRoute } from '../components/LayoutShell';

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

const FORM_COPY: Record<
  ComplaintLanguage,
  {
    heading: string;
    subtitle: string;
    titleLabel: string;
    titlePlaceholder: string;
    descLabel: string;
    descPlaceholder: string;
    locLabel: string;
    peopleLabel: string;
    anonLabel: string;
    anonHint: string;
    submitBtn: string;
  }
> = {
  en: {
    heading: 'Smart Multilingual Grievance Registration',
    subtitle:
      'Submit in English or Hindi. Leave Category, Department, or Priority on Auto to let GRIP AI classify urgency, sentiment, and duplicate clusters.',
    titleLabel: 'Complaint Title',
    titlePlaceholder: 'e.g. Afternoon HVAC failure on North Wing Floor 2',
    descLabel: 'Detailed Description',
    descPlaceholder: 'Include symptoms, frequency, number of people impacted, and operational impact...',
    locLabel: 'Location / Zone',
    peopleLabel: 'People Affected',
    anonLabel: 'Submit Confidentially (Anonymous)',
    anonHint:
      'Hides your personal name and email from operational staff. You will receive a private Tracking Code (TRK-XXXXXX).',
    submitBtn: 'Submit Grievance',
  },
  hi: {
    heading: 'स्मार्ट बहुभाषी शिकायत पंजीकरण (Hindi / English)',
    subtitle:
      'आप हिंदी में शिकायत दर्ज कर सकते हैं। GRIP AI स्वतः अंग्रेजी सारांश, प्राथमिकता और समान शिकायतों की पहचान करेगा।',
    titleLabel: 'शिकायत का शीर्षक (Complaint Title)',
    titlePlaceholder: 'उदा. मुख्य छात्रावास ब्लॉक में पानी की सप्लाई तीन दिन से बंद है',
    descLabel: 'विस्तृत विवरण (Detailed Description)',
    descPlaceholder: 'समस्या का समय, स्थान, प्रभावित लोगों की संख्या और प्रभाव लिखें...',
    locLabel: 'स्थान / क्षेत्र (Location)',
    peopleLabel: 'प्रभावित व्यक्ति (Affected)',
    anonLabel: 'गोपनीय रूप से दर्ज करें (Confidential)',
    anonHint:
      'आपकी व्यक्तिगत पहचान कर्मचारियों से छुपी रहेगी और आपको एक निजी ट्रैकिंग कोड मिलेगा।',
    submitBtn: 'शिकायत दर्ज करें (Submit)',
  },
};

export function SubmitComplaintPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { authFetch, user } = useAuth();
  const [language, setLanguage] = useState<ComplaintLanguage>('en');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Auto-Detect');
  const [department, setDepartment] = useState('Auto-Assign');
  const [location, setLocation] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState('Auto-Prioritize');
  const [affectedPeopleCount, setAffectedPeopleCount] = useState(1);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachment, setAttachment] = useState<PreparedAttachment | undefined>(undefined);
  const [compressingFile, setCompressingFile] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState<PreSubmitAnalysis | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    complaint: Complaint;
    analysis: PreSubmitAnalysis;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copy = FORM_COPY[language];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(undefined);
      return;
    }
    setError(null);
    setCompressingFile(true);
    try {
      const prepared = await prepareAttachmentUpload(file);
      setAttachment(prepared);
    } catch (err) {
      setAttachment(undefined);
      setError(err instanceof Error ? err.message : 'Unable to prepare attachment.');
    } finally {
      setCompressingFile(false);
    }
  }

  async function runPreSubmitAnalysis() {
    if (!title.trim() && !description.trim()) {
      setError('Enter a complaint title or description first to run intelligence analysis.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const res = await authFetch('/api/complaints/analyze', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          location,
          incidentDate,
          category,
          department,
          language,
          affectedPeopleCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setAnalysis(data as PreSubmitAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze complaint.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await authFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category,
          department,
          location,
          incidentDate,
          priority,
          isAnonymous,
          language,
          affectedPeopleCount,
          attachment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      setSubmittedRecord(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register grievance.');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setTitle('');
    setDescription('');
    setCategory('Auto-Detect');
    setDepartment('Auto-Assign');
    setLocation('');
    setPriority('Auto-Prioritize');
    setAffectedPeopleCount(1);
    setIsAnonymous(false);
    setAttachment(undefined);
    setAnalysis(null);
    setSubmittedRecord(null);
    setError(null);
  }

  if (submittedRecord) {
    const { complaint, analysis: triaged } = submittedRecord;
    return (
      <div className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-slate-500">
                Registered · {complaint.id}
                {complaint.isAnonymous ? ' · Confidential Submission' : ''}
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-slate-950">
                {complaint.title}
              </h2>
            </div>
          </div>
          <StatusTag status={complaint.status} />
        </div>

        {complaint.trackingCode && (
          <div className="mt-4 flex flex-col justify-between gap-2 rounded-md border border-slate-300 bg-slate-50 px-4 py-3 text-xs sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-slate-800">
              <Lock className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span>
                Save your private Reference ID &amp; Tracking Code for confidential status checks:
              </span>
            </div>
            <span className="font-mono font-bold text-slate-950">
              {complaint.id} / {complaint.trackingCode}
            </span>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Category</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{complaint.category}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Department</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{complaint.department}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Priority &amp; Impact</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <PriorityTag priority={complaint.priority} />
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sentiment</p>
            <div className="mt-1">
              <SentimentTag
                sentiment={complaint.sentiment}
                frustrationScore={complaint.frustrationScore}
              />
            </div>
          </div>
        </div>

        {complaint.translatedSummary && (
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-semibold text-slate-900">Translated English Summary</p>
            <p className="mt-1 text-slate-700">{complaint.translatedSummary}</p>
          </div>
        )}

        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">Automated Root Cause Triage</span>
            <ProvenanceLabel source={complaint.analysisSource} />
          </div>
          <p className="mt-2 leading-relaxed text-slate-700">
            {complaint.aiRootCauseHypothesis}
          </p>
          {triaged.confidenceFactors && triaged.confidenceFactors.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
              {triaged.confidenceFactors.map((factor, idx) => (
                <li key={idx}>{factor}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-slate-500">{triaged.notice}</p>
          {complaint.clusterId && (
            <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-2.5 font-medium text-slate-900">
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Automatically grouped into recurring cluster{' '}
                <span className="font-mono">{complaint.clusterId}</span>
                {complaint.similarityScore ? ` (${complaint.similarityScore}% similarity)` : ''}.
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              onNavigate(user?.role === 'admin' ? 'complaints' : 'user-dashboard')
            }
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {user?.role === 'admin' ? 'Open Complaint Ledger' : 'Track on My Dashboard'}
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            Submit Another Complaint
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">{copy.heading}</h2>
            <p className="mt-1 text-xs text-slate-500">{copy.subtitle}</p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1 shrink-0">
            <Globe className="ml-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                language === 'en' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                language === 'hi' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="grv-title" className="block text-xs font-medium text-slate-700">
            {copy.titleLabel}
          </label>
          <input
            id="grv-title"
            type="text"
            required
            minLength={5}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={copy.titlePlaceholder}
            className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="grv-desc" className="block text-xs font-medium text-slate-700">
            {copy.descLabel}
          </label>
          <textarea
            id="grv-desc"
            required
            minLength={15}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={copy.descPlaceholder}
            className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="grv-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <select
              id="grv-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="grv-dept" className="block text-xs font-medium text-slate-700">
              Target Department
            </label>
            <select
              id="grv-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="sm:col-span-1">
            <label htmlFor="grv-location" className="block text-xs font-medium text-slate-700">
              {copy.locLabel}
            </label>
            <input
              id="grv-location"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. North Wing"
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="grv-date" className="block text-xs font-medium text-slate-700">
              Incident Date
            </label>
            <input
              id="grv-date"
              type="date"
              required
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="grv-priority" className="block text-xs font-medium text-slate-700">
              Priority
            </label>
            <select
              id="grv-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              <option value="Auto-Prioritize">Auto-Prioritize</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label htmlFor="grv-people" className="block text-xs font-medium text-slate-700">
              {copy.peopleLabel}
            </label>
            <input
              id="grv-people"
              type="number"
              min={1}
              max={10000}
              value={affectedPeopleCount}
              onChange={(e) => setAffectedPeopleCount(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Anonymous Submission Toggle */}
        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900"
          />
          <div>
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Lock className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
              {copy.anonLabel}
            </span>
            <p className="mt-0.5 text-slate-600">{copy.anonHint}</p>
          </div>
        </label>

        {/* Evidence Upload with Client Compression */}
        <div>
          <span className="block text-xs font-medium text-slate-700">
            Supporting Evidence (Optional · JPG, PNG, WEBP, PDF, TXT · Max 2 MB)
          </span>
          <label
            htmlFor="grv-attachment"
            className="mt-1.5 flex cursor-pointer items-center justify-between rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 hover:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900"
          >
            <span className="inline-flex items-center gap-2">
              <FileUp className="h-4 w-4 text-slate-600" aria-hidden="true" />
              {compressingFile
                ? 'Compressing image before upload…'
                : attachment
                ? `${attachment.name} (${Math.max(1, Math.round(attachment.size / 1024))} KB${
                    attachment.compressed ? ' · compressed' : ''
                  })`
                : 'Images are automatically compressed before secure server storage'}
            </span>
            <input
              id="grv-attachment"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,image/jpeg,image/png,image/webp,application/pdf,text/plain"
              onChange={handleFileChange}
              className="sr-only"
            />
            <span className="font-medium text-slate-900">Browse</span>
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={runPreSubmitAnalysis}
            disabled={analyzing || submitting || compressingFile}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            {analyzing ? 'Scanning Intelligence…' : 'Preview AI Priority, Sentiment & Duplicates'}
          </button>

          <button
            type="submit"
            disabled={submitting || compressingFile}
            className="rounded-md bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? 'Submitting & Clustering…' : copy.submitBtn}
          </button>
        </div>
      </form>

      {/* Right: Pre-submit Intelligence Preview */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-950">
                GRIP Intelligence Pre-Check
              </h3>
            </div>
            {analysis && <ProvenanceLabel source={analysis.analysisSource} />}
          </div>

          {!analysis ? (
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Click “Preview AI Priority, Sentiment &amp; Duplicates” to inspect automatic urgency
              scoring, emotional tone detection, Hindi-to-English summary translation, and
              duplicate matches before submitting.
            </p>
          ) : (
            <div className="mt-4 space-y-4 text-xs">
              {analysis.requiresImmediateAttention && (
                <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-900">
                  <AlertOctagon className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  Immediate Attention Flagged ({analysis.affectedPeopleCount} people impacted)
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <span className="text-slate-500">Category &amp; Dept</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {analysis.suggestedCategory} · {analysis.suggestedDepartment}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Priority &amp; Impact</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <PriorityTag priority={analysis.suggestedPriority} />
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700">
                      <Users className="h-3 w-3" aria-hidden="true" />
                      {analysis.affectedPeopleCount}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Sentiment &amp; Frustration</span>
                  <div className="mt-0.5">
                    <SentimentTag
                      sentiment={analysis.sentiment}
                      frustrationScore={analysis.frustrationScore}
                    />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Model Confidence</span>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {analysis.confidence}%
                  </p>
                </div>
              </div>

              {analysis.translatedSummary && (
                <div className="rounded-md border border-sky-200 bg-sky-50 p-3 text-sky-950">
                  <p className="font-semibold">English Translation Summary (from Hindi)</p>
                  <p className="mt-1">{analysis.translatedSummary}</p>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-800">Root Cause Hypothesis</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  {analysis.rootCauseHypothesis}
                </p>
                {analysis.confidenceFactors && analysis.confidenceFactors.length > 0 && (
                  <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[11px] font-semibold text-slate-700">
                      Explainable Confidence Evidence ({analysis.confidence}%)
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                      {analysis.confidenceFactors.map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {analysis.matchedCluster && (
                <div className="rounded-md border border-orange-200 bg-orange-50 p-3.5 text-orange-900">
                  <p className="font-semibold">
                    Active Issue Cluster Match: {analysis.matchedCluster.id}
                  </p>
                  <p className="mt-1">
                    {analysis.matchedCluster.title} ({analysis.matchedCluster.complaintCount}{' '}
                    existing reports). Submitting links your report to this cluster.
                  </p>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-800">
                  Similar Historical Complaints ({analysis.similarComplaints.length})
                </p>
                {analysis.similarComplaints.length === 0 ? (
                  <p className="mt-1 text-slate-500">
                    No close historical matches detected. This appears distinct.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {analysis.similarComplaints.map((m) => (
                      <li
                        key={m.complaintId}
                        className="rounded border border-slate-200 bg-slate-50 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {m.complaintId}
                          </span>
                          <span className="font-mono text-slate-700 tabular-nums">
                            {m.similarityScore}% match
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{m.title}</p>
                        {m.matchedFactors.length > 0 && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Matched on: {m.matchedFactors.join(', ')}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
                {analysis.notice}
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
