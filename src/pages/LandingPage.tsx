import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, GitBranch, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TrackReferenceModal } from '../components/TrackReferenceModal';
import type { AppRoute } from '../components/LayoutShell';

interface PublicSummary {
  totalComplaints: number;
  resolvedComplaints: number;
  verifiedRootCauses: number;
  overallPreventionEffectiveness: number;
  avgResolutionHours: number;
  activeClustersCount: number;
  repeatRatePercent: number;
  userSatisfactionScore: number;
}

export function LandingPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { isAuthenticated, user } = useAuth();
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);

  useEffect(() => {
    fetch('/api/public/summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setSummary(data);
      })
      .catch(() => {});
  }, []);

  const primaryDestination: AppRoute = isAuthenticated
    ? user?.role === 'admin'
      ? 'admin-dashboard'
      : 'user-dashboard'
    : 'auth';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-slate-950 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            GRIP AI
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
            aria-label="Primary Navigation"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#impact"
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Impact
            </a>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Track Confidential ID
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(primaryDestination)}
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Workspace' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero Split */}
        <section id="top" className="border-b border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-6 py-14 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium tracking-wide text-slate-500">
                  GRIP AI · Grievance Root Cause Intelligence & Prevention Platform
                </p>
                <h1 className="mt-4 font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.12] tracking-tight text-slate-950 text-balance">
                  Don&apos;t just solve today&apos;s complaints. Eliminate the causes of tomorrow&apos;s complaints.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                  GRIP AI unifies multilingual intake, confidential reporting, automated priority
                  and sentiment triage, root cause relationship mapping, and predictive recurrence
                  monitoring in one lightweight operations console.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate(primaryDestination)}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {isAuthenticated ? 'Go to Dashboard' : 'Launch Operations Portal'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setTrackOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Lock className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  Track Confidential ID
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_civic_operations_1796114643491.jpg"
                    alt="Operations intelligence team monitoring root cause clusters and grievance trends"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[280px] flex-col justify-between bg-slate-900 p-8 text-white">
                    <Building2 className="h-8 w-8 text-slate-400" aria-hidden="true" />
                    <div>
                      <p className="font-display text-lg font-semibold">
                        GRIP AI Operations & Root Cause Intelligence
                      </p>
                      <p className="mt-1 text-sm text-slate-300">
                        Real-time priority triage, sentiment tracking, and systemic prevention.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Live KPI Strip */}
          <div className="mt-12 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Tracked Grievances</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {summary ? summary.totalComplaints : '18'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary ? `${summary.resolvedComplaints} resolved` : 'Live records'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Repeat Complaint Rate</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {summary ? `${summary.repeatRatePercent}%` : '44%'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary ? `${summary.activeClustersCount} active root clusters` : '4 active clusters'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Prevention Effectiveness</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {summary ? `${summary.overallPreventionEffectiveness}%` : '68%'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Post-action repeat reduction</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">User Satisfaction Score</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {summary ? `${summary.userSatisfactionScore}/5` : '4.1/5'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Avg resolution {summary ? `${summary.avgResolutionHours}h` : '44.2h'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Statement Comparison: Traditional Ticket Silos vs GRIP AI */}
      <section className="border-b border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500">Why Conventional Portals Fail</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950">
              Closing tickets symptom-by-symptom hides systemic failure patterns.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6">
              <p className="font-mono text-xs font-semibold text-slate-500">
                Traditional Grievance Systems
              </p>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li>
                  <span className="font-semibold text-slate-900">Isolated Ticket Silos:</span>{' '}
                  Paraphrased complaints from different floors or shifts are closed independently
                  without cross-zone grouping.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">Symptom Patching Only:</span>{' '}
                  Manual resets or temporary workarounds close the ticket, leaving the underlying
                  mechanical or policy failure intact.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">Zero Post-Fix Verification:</span>{' '}
                  Once closed, teams have no Fix Tracker to detect when the exact same problem
                  reappears weeks later.
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-slate-900 bg-slate-950 p-6 text-slate-200">
              <p className="font-mono text-xs font-semibold text-emerald-400">
                GRIP AI Closed-Loop Architecture
              </p>
              <ul className="mt-4 space-y-3 text-sm">
                <li>
                  <span className="font-semibold text-white">Semantic &amp; Cross-Zone Clustering:</span>{' '}
                  Matches paraphrased complaints across buildings, departments, and time periods
                  into shared Root Cause Clusters.
                </li>
                <li>
                  <span className="font-semibold text-white">Verified Root Cause Governance:</span>{' '}
                  Separates AI hypotheses (with confidence factors) from Admin-Verified findings
                  before permanent remediation.
                </li>
                <li>
                  <span className="font-semibold text-white">Fix Tracker &amp; PES Scoring:</span>{' '}
                  Monitors post-deployment complaints automatically, alerts on recurrence, and
                  calculates a live Prevention Effectiveness Score.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section id="capabilities" className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">GRIP AI Capabilities</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
            Built to detect urgency, decode root causes, and stop repeat incidents.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-slate-200 bg-white p-7 lg:col-span-7">
            <p className="font-mono text-xs font-medium text-slate-500">
              01. Priority, Sentiment & Multilingual Triage
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              English & Hindi Intake with Automated Urgency & Confidential Tracking
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Submit complaints in English or Hindi, attach compressed photo or PDF evidence, and
              optionally mask personal identity. GRIP AI estimates affected people, frustration
              signals, and duplicate matches before the ticket enters the queue.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-7 lg:col-span-5">
            <p className="font-mono text-xs font-medium text-slate-500">
              02. Root Cause Relationship Map
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Connect Locations, Departments & Underlying Failure Causes
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Visualize how complaints across different zones converge on shared root causes, while
              clearly separating AI hypotheses from administrator-verified findings.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-7 lg:col-span-5">
            <p className="font-mono text-xs font-medium text-slate-500">
              03. Escalation & Scorecard Governance
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Fair Department Benchmarks & SLA Escalations
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Automatically flag overdue or unresolved critical tickets, track authorized reopen
              requests after unsatisfactory closures, and compare department turnaround fairly.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-7 lg:col-span-7">
            <p className="font-mono text-xs font-medium text-slate-500">
              04. Predictive Warnings & GRIP Intelligence Assistant
            </p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Trend Estimates, Preventive Tracking & Diagnostic Answers
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Review category recurrence risk estimates alongside verified pre/post prevention impact,
              and ask the GRIP Intelligence Assistant which departments or root causes need
              immediate intervention.
            </p>
          </div>
        </div>
      </section>

      {/* Workflow Strip */}
      <section id="workflow" className="border-y border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            End-to-End Prevention Workflow
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: 'Step 1',
                title: 'Smart & Confidential Intake',
                desc: 'Multilingual form generates a unique Reference ID and optional confidential Tracking Code.',
              },
              {
                step: 'Step 2',
                title: 'Priority, Sentiment & Clustering',
                desc: 'Detects multi-person impact, frustration cues, and duplicate matches by site and date.',
              },
              {
                step: 'Step 3',
                title: 'Root Cause Mapping & SLA',
                desc: 'Links sites to departments and escalates overdue critical grievances automatically.',
              },
              {
                step: 'Step 4',
                title: 'Preventive Verification',
                desc: 'Measures post-fix complaint drops, collects ratings, and allows authorized reopens.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="font-mono text-xs font-semibold text-slate-500">{item.step}</p>
                <p className="mt-2 font-display text-base font-semibold text-slate-950">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact Section */}
      <section id="impact" className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-slate-500">Operational Outcomes</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
              Measurable reduction in repeat incidents across facilities, transit, and IT.
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs font-semibold">IT & Network Systems</span>
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-slate-950 tabular-nums">
                  100% Drop
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Zero recurring SSO portal drops over 45 days following proxy keep-alive alignment
                  (CLU-002 / PA-002).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-slate-900">
                  <GitBranch className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs font-semibold">Physical Security</span>
                </div>
                <p className="mt-2 font-mono text-xl font-bold text-slate-950 tabular-nums">
                  24h Alerting
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Detected post-firmware badge failure recurrence automatically, pivoting fix to
                  PoE switch UPS isolation.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-7 lg:col-span-5">
            <blockquote className="text-sm leading-relaxed text-slate-700">
              “Before GRIP AI, our maintenance and IT teams closed the same tickets every month
              because nobody saw the cross-building cluster. Linking incoming complaints to
              verified root causes cut our repeat backlog in half within one quarter.”
            </blockquote>
            <div className="mt-6 flex items-center gap-3.5 border-t border-slate-200 pt-5">
              <div className="h-12 w-12 overflow-hidden rounded-md border border-slate-200 bg-slate-200 shrink-0">
                {!avatarError ? (
                  <img
                    src="/src/assets/images/avatar_operations_director_1796114643327.jpg"
                    alt="Dr. Maya Lin, Director of Operations"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-slate-900 text-xs font-semibold text-white">
                    ML
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-950">Dr. Maya Lin</p>
                <p className="text-xs text-slate-600">
                  Operations Intelligence Director · GRIP AI Municipal Operations
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <span>GRIP AI</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-normal text-xs text-slate-600">
              Grievance Root Cause Intelligence &amp; Repeat Prevention
            </span>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="hover:text-slate-900"
            >
              Portal Sign In
            </button>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="hover:text-slate-900"
            >
              Track Confidential ID
            </button>
            <a href="#capabilities" className="hover:text-slate-900">
              Capabilities
            </a>
          </div>
        </div>
      </footer>

      <TrackReferenceModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </div>
  );
}
