export type UserRole = 'user' | 'admin';

export type ComplaintCategory =
  | 'Infrastructure'
  | 'Technical Issues'
  | 'Administration'
  | 'Transport'
  | 'Security'
  | 'Other';

export type ComplaintPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type ComplaintStatus = 'Pending' | 'In Progress' | 'Under Prevention' | 'Resolved';

export type AnalysisSource = 'gemini_ai' | 'rule_based' | 'admin_verified';

export type SentimentTone = 'Negative' | 'Neutral' | 'Positive';

export type ComplaintLanguage = 'en' | 'hi';

export type PreventionStatus =
  | 'Proposed'
  | 'Scheduled'
  | 'In Progress'
  | 'Implemented'
  | 'Monitoring'
  | 'Verified Effective'
  | 'Ineffective - Recurred';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  createdAt: string;
}

export interface ComplaintHistoryEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  note: string;
}

export interface EscalationEntry {
  id: string;
  timestamp: string;
  reason: string;
  escalatedTo: string;
  actor: string;
}

export interface SupportingAttachment {
  name: string;
  size: number;
  type: string;
  storageId?: string;
  compressed?: boolean;
}

export interface SimilarComplaintMatch {
  complaintId: string;
  title: string;
  similarityScore: number;
  status: ComplaintStatus;
  clusterId?: string;
  matchedFactors: string[];
}

export interface ComplaintFeedback {
  rating: number;
  comment: string;
  submittedAt: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  aiSuggestedCategory: ComplaintCategory;
  department: string;
  location: string;
  incidentDate: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  submittedById: string;
  submittedByName: string;
  submittedByEmail: string;
  isAnonymous: boolean;
  trackingCode?: string;
  language: ComplaintLanguage;
  translatedSummary?: string;
  sentiment: SentimentTone;
  frustrationScore: number;
  sentimentSignals: string[];
  affectedPeopleCount: number;
  requiresImmediateAttention: boolean;
  isOverdue: boolean;
  escalated: boolean;
  escalationLevel: number;
  escalationHistory: EscalationEntry[];
  reopenCount: number;
  unsatisfactoryClosure?: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  attachment?: SupportingAttachment;
  clusterId?: string;
  similarityScore?: number;
  similarComplaintIds: string[];
  duplicateMatches?: SimilarComplaintMatch[];
  aiRootCauseHypothesis: string;
  aiConfidence: number;
  confidenceFactors?: string[];
  analysisSource: AnalysisSource;
  verifiedRootCause?: string;
  isRepeatComplaint: boolean;
  feedback?: ComplaintFeedback;
  history: ComplaintHistoryEntry[];
}

export interface RootCauseCluster {
  id: string;
  title: string;
  category: ComplaintCategory;
  department: string;
  affectedLocations: string[];
  rootCauseStatement: string;
  confidence: number;
  verificationStatus: 'ai_proposed' | 'rule_based_proposed' | 'admin_verified';
  verifiedBy?: string;
  verifiedAt?: string;
  supportingEvidence: string[];
  complaintIds: string[];
  recurrenceAlert: boolean;
  recurrenceVelocity: string;
  recommendedPreventiveAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreventiveAction {
  id: string;
  clusterId: string;
  clusterTitle: string;
  title: string;
  description: string;
  department: string;
  ownerName: string;
  status: PreventionStatus;
  priority: ComplaintPriority;
  targetDate: string;
  implementedAt?: string;
  verifiedEffectiveAt?: string;
  verificationWindowDays?: number;
  verificationNote?: string;
  preActionComplaints: number;
  postActionComplaints: number;
  effectivenessRate: number;
  recurrenceDetectedAfterAction: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CrossRelationshipLink {
  id: string;
  type: 'cross_department' | 'shared_zone' | 'temporal_spike';
  sourceClusterId: string;
  targetClusterId?: string;
  departments: string[];
  locations: string[];
  timePeriod: string;
  strengthScore: number;
  summary: string;
}

export interface AppNotification {
  id: string;
  userId?: string;
  targetRole: UserRole | 'all';
  severity: 'info' | 'warning' | 'critical' | 'resolved';
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType: 'complaint' | 'cluster' | 'prevention' | 'auth' | 'assistant' | 'escalation';
  targetId: string;
  details: string;
}

export interface PreSubmitAnalysis {
  suggestedCategory: ComplaintCategory;
  suggestedDepartment: string;
  suggestedPriority: ComplaintPriority;
  affectedPeopleCount: number;
  requiresImmediateAttention: boolean;
  sentiment: SentimentTone;
  frustrationScore: number;
  sentimentSignals: string[];
  detectedLanguage: ComplaintLanguage;
  translatedSummary?: string;
  rootCauseHypothesis: string;
  recommendedPrevention: string;
  confidence: number;
  confidenceFactors: string[];
  analysisSource: 'gemini_ai' | 'rule_based';
  notice: string;
  similarComplaints: SimilarComplaintMatch[];
  matchedCluster?: {
    id: string;
    title: string;
    complaintCount: number;
    verificationStatus: RootCauseCluster['verificationStatus'];
  };
}

export interface DepartmentScorecardRow {
  department: string;
  total: number;
  resolved: number;
  pending: number;
  repeated: number;
  avgHours: number;
  repeatFrequencyPercent: number;
  preventiveCompletionPercent: number;
  score: number;
}

export interface PredictiveRiskItem {
  category: string;
  currentCount: number;
  previousCount: number;
  growthPercent: number;
  estimatedRiskLevel: 'High Risk' | 'Elevated' | 'Moderate' | 'Low';
  estimatedRecurrenceProbability: number;
  earlyWarning: string;
  isEstimate: true;
}

export interface AnalyticsSummary {
  aiMode: 'gemini_live' | 'deterministic_nlp';
  kpis: {
    totalComplaints: number;
    resolvedComplaints: number;
    pendingComplaints: number;
    criticalComplaints: number;
    repeatedComplaints: number;
    repeatRatePercent: number;
    avgResolutionHours: number;
    verifiedRootCauses: number;
    activeRecurrenceAlerts: number;
    overallPreventionEffectiveness: number;
    overdueComplaints: number;
    escalatedComplaints: number;
    userSatisfactionScore: number;
    satisfactionPercent: number;
    feedbackCount: number;
  };
  pesMetrics: {
    score: number;
    verifiedEffectiveCount: number;
    recurredCount: number;
    monitoringCount: number;
    totalPreReports: number;
    totalPostReports: number;
    formulaNote: string;
  };
  crossRelationships: CrossRelationshipLink[];
  sentimentBreakdown: {
    negative: number;
    neutral: number;
    positive: number;
    avgFrustration: number;
  };
  monthlyTrends: Array<{
    month: string;
    total: number;
    repeated: number;
    resolved: number;
  }>;
  departmentDistribution: Array<{
    department: string;
    total: number;
    resolved: number;
    pending: number;
    repeated: number;
    avgHours: number;
  }>;
  departmentScorecard: DepartmentScorecardRow[];
  categoryDistribution: Array<{
    category: string;
    count: number;
    repeated: number;
  }>;
  rootCauseFrequency: Array<{
    clusterId: string;
    title: string;
    count: number;
    verified: boolean;
    confidence: number;
  }>;
  preventionEffectivenessSeries: Array<{
    actionTitle: string;
    beforeCount: number;
    afterCount: number;
    reductionPercent: number;
  }>;
  predictiveAnalytics: PredictiveRiskItem[];
  heatmapData: Array<{
    location: string;
    categories: Record<ComplaintCategory, number>;
    total: number;
  }>;
}

export interface AssistantResponse {
  answer: string;
  source: 'gemini_ai' | 'rule_based';
  sourceNote: string;
  referencedClusterIds: string[];
  referencedComplaintIds: string[];
  suggestedFollowUps: string[];
}
