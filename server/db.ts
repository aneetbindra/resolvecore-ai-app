import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from './auth.ts';
import type {
  AnalyticsSummary,
  AppNotification,
  AuditLogEntry,
  Complaint,
  ComplaintCategory,
  DepartmentScorecardRow,
  PredictiveRiskItem,
  PreventiveAction,
  PublicUser,
  RootCauseCluster,
} from '../src/types.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface GrievanceDatabase {
  users: StoredUser[];
  complaints: Complaint[];
  clusters: RootCauseCluster[];
  preventiveActions: PreventiveAction[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  sequenceCounter: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'grievance-store.json');

function createSeedDatabase(): GrievanceDatabase {
  const adminUser: StoredUser = {
    id: 'USR-ADMIN-01',
    name: 'Dr. Maya Lin',
    email: 'admin@resolvecore.org',
    role: 'admin',
    department: 'Operations Intelligence',
    createdAt: '2026-06-01T08:00:00.000Z',
    passwordHash: hashPassword('AdminDemo#2026'),
  };

  const user1: StoredUser = {
    id: 'USR-001',
    name: 'Elena Vance',
    email: 'elena.vance@org.edu',
    role: 'user',
    department: 'Research Labs',
    createdAt: '2026-06-10T09:00:00.000Z',
    passwordHash: hashPassword('UserDemo#2026'),
  };

  const user2: StoredUser = {
    id: 'USR-002',
    name: 'Marcus Chen',
    email: 'marcus.chen@org.edu',
    role: 'user',
    department: 'Engineering Block',
    createdAt: '2026-06-15T10:30:00.000Z',
    passwordHash: hashPassword('UserDemo#2026'),
  };

  const user3: StoredUser = {
    id: 'USR-003',
    name: 'Priya Nair',
    email: 'priya.nair@org.edu',
    role: 'user',
    department: 'Operations Support',
    createdAt: '2026-07-02T11:15:00.000Z',
    passwordHash: hashPassword('UserDemo#2026'),
  };

  const clusters: RootCauseCluster[] = [
    {
      id: 'CLU-001',
      title: 'North Wing HVAC Chiller & Airflow Oscillations',
      category: 'Infrastructure',
      department: 'Facilities & Engineering',
      affectedLocations: ['North Wing - Floor 2', 'North Wing - Floor 3', 'Building B Labs'],
      rootCauseStatement:
        'Aging variable air volume (VAV) damper actuators on the North Wing riser lose calibration under afternoon thermal load spikes, starving Zones 2B–3D of chilled air.',
      confidence: 94,
      verificationStatus: 'admin_verified',
      verifiedBy: 'Dr. Maya Lin',
      verifiedAt: '2026-10-18T14:20:00.000Z',
      supportingEvidence: [
        '5 independent reports citing afternoon temperature spikes above 28°C in North Wing rooms.',
        'Maintenance BMS telemetry confirmed VAV damper actuator stalling on Zone 2B/3C.',
      ],
      complaintIds: [
        'GRV-2026-0101',
        'GRV-2026-0104',
        'GRV-2026-0109',
        'GRV-2026-0114',
        'GRV-2026-0117',
      ],
      recurrenceAlert: true,
      recurrenceVelocity: '3 reports in last 21 days',
      recommendedPreventiveAction:
        'Replace failing pneumatic VAV actuators across North Wing Zones 2–3 with digital feedback actuators and enable automated BMS drift alerts.',
      createdAt: '2026-08-20T10:00:00.000Z',
      updatedAt: '2026-11-26T09:15:00.000Z',
    },
    {
      id: 'CLU-002',
      title: 'SSO Token Timeout & Portal Session Drops',
      category: 'Technical Issues',
      department: 'IT & Network Systems',
      affectedLocations: ['Engineering Block', 'Remote VPN', 'Main Administration Hub'],
      rootCauseStatement:
        'Reverse proxy idle connection timeout (60s) was shorter than the identity provider SAML token silent-refresh interval, terminating active submissions.',
      confidence: 91,
      verificationStatus: 'admin_verified',
      verifiedBy: 'Dr. Maya Lin',
      verifiedAt: '2026-09-25T16:10:00.000Z',
      supportingEvidence: [
        '4 users reported HTTP 401 session drops mid-form between 09:00 and 11:30.',
        'Nginx ingress trace showed connection close before IdP token renewal.',
      ],
      complaintIds: [
        'GRV-2026-0102',
        'GRV-2026-0105',
        'GRV-2026-0107',
        'GRV-2026-0111',
      ],
      recurrenceAlert: false,
      recurrenceVelocity: 'Stabilized (0 new reports in 18 days)',
      recommendedPreventiveAction:
        'Align reverse proxy keep-alive timeout to 300s and enable pre-expiry silent JWT refresh in portal middleware.',
      createdAt: '2026-07-18T11:00:00.000Z',
      updatedAt: '2026-11-12T15:00:00.000Z',
    },
    {
      id: 'CLU-003',
      title: 'Route 4 Evening Shuttle Bottleneck & Missed Stops',
      category: 'Transport',
      department: 'Campus & Fleet Transit',
      affectedLocations: ['West Gate Hub', 'South Transit Bay'],
      rootCauseStatement:
        'AI Hypothesis: Fixed 17:30 dispatch schedule collides with shift-change outbound traffic at West Gate, causing full coaches to bypass South Transit Bay.',
      confidence: 84,
      verificationStatus: 'ai_proposed',
      supportingEvidence: [
        '4 commuters reported Route 4 shuttles arriving at full capacity or skipping 17:40 West Gate pickup.',
        'All incidents cluster between 17:20 and 18:05 on Tuesdays–Thursdays.',
      ],
      complaintIds: [
        'GRV-2026-0106',
        'GRV-2026-0112',
        'GRV-2026-0115',
        'GRV-2026-0118',
      ],
      recurrenceAlert: true,
      recurrenceVelocity: '4 reports in 30 days (rising)',
      recommendedPreventiveAction:
        'Add an express relief shuttle on Route 4 between 17:15 and 18:15 and stagger West Gate staging lanes.',
      createdAt: '2026-09-14T18:00:00.000Z',
      updatedAt: '2026-11-28T18:20:00.000Z',
    },
    {
      id: 'CLU-004',
      title: 'South Annex Badge Reader Desynchronization',
      category: 'Security',
      department: 'Physical Security',
      affectedLocations: ['South Annex Entry', 'South Annex Loading Bay'],
      rootCauseStatement:
        'AI Hypothesis: PoE switch voltage sags during evening lighting ramp cause South Annex door controllers to drop offline cache and reject valid badges.',
      confidence: 79,
      verificationStatus: 'ai_proposed',
      supportingEvidence: [
        '3 reports of valid employee badges flashing red at South Annex after 19:00.',
        'Recurred after initial controller reboot (PA-004 marked Implemented).',
      ],
      complaintIds: ['GRV-2026-0108', 'GRV-2026-0113', 'GRV-2026-0116'],
      recurrenceAlert: true,
      recurrenceVelocity: 'Recurred post-intervention',
      recommendedPreventiveAction:
        'Install dedicated inline UPS on South Annex PoE access switch and migrate badge controllers to isolated power circuit.',
      createdAt: '2026-10-05T20:00:00.000Z',
      updatedAt: '2026-11-29T07:45:00.000Z',
    },
  ];

  const baseComplaints: Complaint[] = [
    {
      id: 'GRV-2026-0101',
      title: 'Overheating in North Wing Floor 2 Lab Suites',
      description: 'Afternoon temperatures in North Wing Floor 2 reached 29°C despite thermostat set to 21°C. Airflow from ceiling vents is barely perceptible.',
      category: 'Infrastructure',
      aiSuggestedCategory: 'Infrastructure',
      department: 'Facilities & Engineering',
      location: 'North Wing - Floor 2',
      incidentDate: '2026-07-14',
      priority: 'High',
      status: 'Resolved',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 62,
      sentimentSignals: ['barely perceptible', 'overheating'],
      affectedPeopleCount: 14,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-07-14T15:10:00.000Z',
      updatedAt: '2026-07-16T11:30:00.000Z',
      resolvedAt: '2026-07-16T11:30:00.000Z',
      resolutionNotes: 'Reset Zone 2B damper manually; linked to VAV actuator wear assessment.',
      clusterId: 'CLU-001',
      similarityScore: 93,
      similarComplaintIds: ['GRV-2026-0104', 'GRV-2026-0109'],
      aiRootCauseHypothesis: 'VAV damper actuator stalling under afternoon cooling load.',
      aiConfidence: 92,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[0].rootCauseStatement,
      isRepeatComplaint: false,
      feedback: {
        rating: 4,
        comment: 'Technician responded quickly, though warmth returned a few weeks later.',
        submittedAt: '2026-07-17T09:00:00.000Z',
      },
      history: [
        { id: 'HIS-101-1', timestamp: '2026-07-14T15:10:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Submitted grievance for North Wing Floor 2 cooling.' },
        { id: 'HIS-101-2', timestamp: '2026-07-16T11:30:00.000Z', actorName: adminUser.name, actorRole: 'admin', action: 'Status Updated to Resolved', note: 'Reset Zone 2B damper manually.' },
      ],
    },
    {
      id: 'GRV-2026-0102',
      title: 'Portal SSO logs users out during expense submission',
      description: 'When filling out long portal forms, single sign-on times out silently after a couple of minutes and loses unsaved session state.',
      category: 'Technical Issues',
      aiSuggestedCategory: 'Technical Issues',
      department: 'IT & Network Systems',
      location: 'Main Administration Hub',
      incidentDate: '2026-07-18',
      priority: 'High',
      status: 'Resolved',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 68,
      sentimentSignals: ['loses unsaved', 'times out'],
      affectedPeopleCount: 25,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-07-18T10:15:00.000Z',
      updatedAt: '2026-07-20T16:00:00.000Z',
      resolvedAt: '2026-07-20T16:00:00.000Z',
      resolutionNotes: 'Cleared session cache and increased cookie max-age temporarily.',
      clusterId: 'CLU-002',
      similarityScore: 91,
      similarComplaintIds: ['GRV-2026-0105', 'GRV-2026-0107'],
      aiRootCauseHypothesis: 'Gateway timeout mismatch with IdP silent token refresh.',
      aiConfidence: 90,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[1].rootCauseStatement,
      isRepeatComplaint: false,
      feedback: {
        rating: 5,
        comment: 'Root cause fix implemented later in September completely stopped the drops.',
        submittedAt: '2026-09-29T10:15:00.000Z',
      },
      history: [
        { id: 'HIS-102-1', timestamp: '2026-07-18T10:15:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported SSO session timeout.' },
        { id: 'HIS-102-2', timestamp: '2026-07-20T16:00:00.000Z', actorName: adminUser.name, actorRole: 'admin', action: 'Resolved', note: 'Cleared session cache and scheduled proxy timeout audit.' },
      ],
    },
    {
      id: 'GRV-2026-0103',
      title: 'Delayed vendor onboarding paperwork at Records Desk',
      description: 'Procurement onboarding packet submitted 11 business days ago has no status visibility and appears stuck between compliance sign-off desks.',
      category: 'Administration',
      aiSuggestedCategory: 'Administration',
      department: 'Administration & Records',
      location: 'Main Administration Hub',
      incidentDate: '2026-08-03',
      priority: 'Medium',
      status: 'Resolved',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Neutral',
      frustrationScore: 42,
      sentimentSignals: ['delayed', 'stuck'],
      affectedPeopleCount: 2,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-08-03T09:20:00.000Z',
      updatedAt: '2026-08-07T14:00:00.000Z',
      resolvedAt: '2026-08-07T14:00:00.000Z',
      resolutionNotes: 'Processed packet and added digital queue tracking tag.',
      similarComplaintIds: [],
      aiRootCauseHypothesis: 'Manual paper handoff lacking SLA escalation reminders.',
      aiConfidence: 82,
      analysisSource: 'rule_based',
      isRepeatComplaint: false,
      feedback: {
        rating: 4,
        comment: 'Resolved promptly once escalated.',
        submittedAt: '2026-08-08T11:00:00.000Z',
      },
      history: [
        { id: 'HIS-103-1', timestamp: '2026-08-03T09:20:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Submitted onboarding delay report.' },
        { id: 'HIS-103-2', timestamp: '2026-08-07T14:00:00.000Z', actorName: adminUser.name, actorRole: 'admin', action: 'Resolved', note: 'Completed compliance sign-off and notified submitter.' },
      ],
    },
    {
      id: 'GRV-2026-0104',
      title: 'Stuffy air and 28°C heat on North Wing Floor 3',
      description: 'Air conditioning in North Wing Floor 3 drops off every afternoon around 14:00. Multiple lab instruments triggered thermal warnings.',
      category: 'Infrastructure',
      aiSuggestedCategory: 'Infrastructure',
      department: 'Facilities & Engineering',
      location: 'North Wing - Floor 3',
      incidentDate: '2026-08-19',
      priority: 'Critical',
      status: 'Resolved',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 79,
      sentimentSignals: ['thermal warnings', 'drops off'],
      affectedPeopleCount: 22,
      requiresImmediateAttention: true,
      isOverdue: false,
      escalated: true,
      escalationLevel: 1,
      escalationHistory: [
        { id: 'ESC-104-1', timestamp: '2026-08-20T09:00:00.000Z', reason: 'Critical lab thermal alert', escalatedTo: 'Facilities & Engineering Lead', actor: 'Smart Escalation Engine' },
      ],
      reopenCount: 0,
      createdAt: '2026-08-19T14:40:00.000Z',
      updatedAt: '2026-08-21T10:15:00.000Z',
      resolvedAt: '2026-08-21T10:15:00.000Z',
      resolutionNotes: 'Temporary portable chiller unit placed; clustered under CLU-001.',
      clusterId: 'CLU-001',
      similarityScore: 89,
      similarComplaintIds: ['GRV-2026-0101', 'GRV-2026-0109'],
      aiRootCauseHypothesis: 'Shared North Wing VAV actuator stalling during peak load.',
      aiConfidence: 93,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[0].rootCauseStatement,
      isRepeatComplaint: true,
      history: [
        { id: 'HIS-104-1', timestamp: '2026-08-19T14:40:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Flagged critical thermal warning on Floor 3.' },
        { id: 'HIS-104-2', timestamp: '2026-08-19T14:41:00.000Z', actorName: 'Intelligence Engine', actorRole: 'system', action: 'Linked to Cluster CLU-001', note: '89% similarity matched with GRV-2026-0101.' },
      ],
    },
    {
      id: 'GRV-2026-0105',
      title: 'Repeated 401 session expiration on Finance Portal',
      description: 'Engineering procurement approvals fail after 90 seconds because the SSO token throws an authentication expired popup.',
      category: 'Technical Issues',
      aiSuggestedCategory: 'Technical Issues',
      department: 'IT & Network Systems',
      location: 'Engineering Block',
      incidentDate: '2026-08-28',
      priority: 'High',
      status: 'Resolved',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 71,
      sentimentSignals: ['repeated', 'fail'],
      affectedPeopleCount: 16,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-08-28T11:05:00.000Z',
      updatedAt: '2026-08-29T17:00:00.000Z',
      resolvedAt: '2026-08-29T17:00:00.000Z',
      resolutionNotes: 'Applied interim token lifetime bump while ingress fix prepared.',
      clusterId: 'CLU-002',
      similarityScore: 88,
      similarComplaintIds: ['GRV-2026-0102', 'GRV-2026-0107'],
      aiRootCauseHypothesis: 'Proxy idle timeout shorter than IdP refresh interval.',
      aiConfidence: 90,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[1].rootCauseStatement,
      isRepeatComplaint: true,
      history: [{ id: 'HIS-105-1', timestamp: '2026-08-28T11:05:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported 401 expiration on Finance Portal.' }],
    },
    {
      id: 'GRV-2026-0106',
      title: 'Route 4 shuttle completely full and bypassed West Gate',
      description: 'At 17:35 the Route 4 evening shuttle drove past 18 waiting staff at West Gate Hub because it was already packed from North Plaza.',
      category: 'Transport',
      aiSuggestedCategory: 'Transport',
      department: 'Campus & Fleet Transit',
      location: 'West Gate Hub',
      incidentDate: '2026-09-08',
      priority: 'Medium',
      status: 'Resolved',
      submittedById: user3.id,
      submittedByName: user3.name,
      submittedByEmail: user3.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 64,
      sentimentSignals: ['bypassed', 'waiting'],
      affectedPeopleCount: 18,
      requiresImmediateAttention: true,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-09-08T17:50:00.000Z',
      updatedAt: '2026-09-10T12:00:00.000Z',
      resolvedAt: '2026-09-10T12:00:00.000Z',
      resolutionNotes: 'Notified fleet dispatch supervisor.',
      clusterId: 'CLU-003',
      similarityScore: 86,
      similarComplaintIds: ['GRV-2026-0112', 'GRV-2026-0115'],
      aiRootCauseHypothesis: 'Peak shift-change bottleneck without overflow coach dispatch.',
      aiConfidence: 84,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: false,
      feedback: {
        rating: 2,
        comment: 'The bus still skipped West Gate the next week.',
        submittedAt: '2026-09-15T18:10:00.000Z',
      },
      unsatisfactoryClosure: true,
      history: [{ id: 'HIS-106-1', timestamp: '2026-09-08T17:50:00.000Z', actorName: user3.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported missed evening shuttle pickup.' }],
    },
    {
      id: 'GRV-2026-0107',
      title: 'VPN and SSO portal disconnects mid-upload',
      description: 'Uploading compliance PDFs over Remote VPN results in immediate SSO session invalidation after roughly one minute of activity.',
      category: 'Technical Issues',
      aiSuggestedCategory: 'Technical Issues',
      department: 'IT & Network Systems',
      location: 'Remote VPN',
      incidentDate: '2026-09-16',
      priority: 'High',
      status: 'Resolved',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 66,
      sentimentSignals: ['invalidation', 'disconnects'],
      affectedPeopleCount: 8,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-09-16T09:45:00.000Z',
      updatedAt: '2026-09-25T16:15:00.000Z',
      resolvedAt: '2026-09-25T16:15:00.000Z',
      resolutionNotes: 'Resolved permanently via PA-002 reverse proxy keep-alive update.',
      clusterId: 'CLU-002',
      similarityScore: 85,
      similarComplaintIds: ['GRV-2026-0102', 'GRV-2026-0105'],
      aiRootCauseHypothesis: 'Reverse proxy idle timeout mismatch.',
      aiConfidence: 91,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[1].rootCauseStatement,
      isRepeatComplaint: true,
      history: [{ id: 'HIS-107-1', timestamp: '2026-09-16T09:45:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported VPN SSO disconnect.' }],
    },
    {
      id: 'GRV-2026-0108',
      title: 'South Annex main badge reader rejects valid ID cards at night',
      description: 'After 19:30, the card reader at South Annex Entry blinks red twice even for active security-cleared staff.',
      category: 'Security',
      aiSuggestedCategory: 'Security',
      department: 'Physical Security',
      location: 'South Annex Entry',
      incidentDate: '2026-10-04',
      priority: 'High',
      status: 'Resolved',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 61,
      sentimentSignals: ['rejects'],
      affectedPeopleCount: 9,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-10-04T20:10:00.000Z',
      updatedAt: '2026-10-06T09:30:00.000Z',
      resolvedAt: '2026-10-06T09:30:00.000Z',
      resolutionNotes: 'Rebooted door controller and resynced badge table.',
      clusterId: 'CLU-004',
      similarityScore: 84,
      similarComplaintIds: ['GRV-2026-0113', 'GRV-2026-0116'],
      aiRootCauseHypothesis: 'PoE switch voltage dip causing controller cache desync.',
      aiConfidence: 78,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: false,
      history: [{ id: 'HIS-108-1', timestamp: '2026-10-04T20:10:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported evening badge rejection at South Annex.' }],
    },
    {
      id: 'GRV-2026-0109',
      title: 'Building B cooling failure and noisy air handlers',
      description: 'Ventilation louvers in Building B Labs rattle loudly and supply warm air every day after 13:30.',
      category: 'Infrastructure',
      aiSuggestedCategory: 'Infrastructure',
      department: 'Facilities & Engineering',
      location: 'Building B Labs',
      incidentDate: '2026-10-15',
      priority: 'High',
      status: 'Resolved',
      submittedById: user3.id,
      submittedByName: user3.name,
      submittedByEmail: user3.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 70,
      sentimentSignals: ['failure', 'warm air'],
      affectedPeopleCount: 15,
      requiresImmediateAttention: true,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-10-15T14:25:00.000Z',
      updatedAt: '2026-10-18T14:25:00.000Z',
      resolvedAt: '2026-10-18T14:25:00.000Z',
      resolutionNotes: 'Verified VAV actuator wear; initiated capital replacement plan PA-001.',
      clusterId: 'CLU-001',
      similarityScore: 87,
      similarComplaintIds: ['GRV-2026-0101', 'GRV-2026-0104'],
      aiRootCauseHypothesis: 'North Wing / Building B VAV actuator failure.',
      aiConfidence: 94,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[0].rootCauseStatement,
      isRepeatComplaint: true,
      history: [{ id: 'HIS-109-1', timestamp: '2026-10-15T14:25:00.000Z', actorName: user3.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported warm airflow and damper rattle in Building B.' }],
    },
    {
      id: 'GRV-2026-0110',
      title: 'Request for ergonomic chair replacement tracking ID',
      description: 'Submitted ergonomic seating request three weeks ago with no department ticket reference or estimated delivery window.',
      category: 'Administration',
      aiSuggestedCategory: 'Administration',
      department: 'Administration & Records',
      location: 'Engineering Block',
      incidentDate: '2026-10-22',
      priority: 'Low',
      status: 'Resolved',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Neutral',
      frustrationScore: 34,
      sentimentSignals: ['factual'],
      affectedPeopleCount: 1,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-10-22T10:00:00.000Z',
      updatedAt: '2026-10-24T15:20:00.000Z',
      resolvedAt: '2026-10-24T15:20:00.000Z',
      resolutionNotes: 'Issued tracking reference #EQ-441 and scheduled delivery.',
      similarComplaintIds: ['GRV-2026-0103'],
      aiRootCauseHypothesis: 'Lack of automated request confirmation receipt in internal portal.',
      aiConfidence: 76,
      analysisSource: 'rule_based',
      isRepeatComplaint: false,
      feedback: {
        rating: 5,
        comment: 'Thank you for the prompt update and delivery.',
        submittedAt: '2026-10-25T10:00:00.000Z',
      },
      history: [{ id: 'HIS-110-1', timestamp: '2026-10-22T10:00:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Requested status update on ergonomic equipment.' }],
    },
    {
      id: 'GRV-2026-0111',
      title: 'SSO session drop reported by remote audit contractor',
      description: 'External audit upload timed out once during legacy bookmark login prior to proxy patch rollout.',
      category: 'Technical Issues',
      aiSuggestedCategory: 'Technical Issues',
      department: 'IT & Network Systems',
      location: 'Remote VPN',
      incidentDate: '2026-11-02',
      priority: 'Medium',
      status: 'Resolved',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Neutral',
      frustrationScore: 39,
      sentimentSignals: ['timed out'],
      affectedPeopleCount: 1,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-02T11:30:00.000Z',
      updatedAt: '2026-11-03T09:10:00.000Z',
      resolvedAt: '2026-11-03T09:10:00.000Z',
      resolutionNotes: 'Migrated contractor to updated SSO ingress endpoint.',
      clusterId: 'CLU-002',
      similarityScore: 82,
      similarComplaintIds: ['GRV-2026-0107', 'GRV-2026-0102'],
      aiRootCauseHypothesis: 'Legacy endpoint routing bypassing updated proxy keep-alive.',
      aiConfidence: 88,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[1].rootCauseStatement,
      isRepeatComplaint: true,
      history: [{ id: 'HIS-111-1', timestamp: '2026-11-02T11:30:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Contractor SSO drop on legacy endpoint.' }],
    },
    {
      id: 'GRV-2026-0112',
      title: '17:30 Route 4 shuttle skipped South Transit Bay stop',
      description: 'Twenty-five minute wait at South Transit Bay because the 17:30 Route 4 bus bypassed the stop with standing-room-only passengers.',
      category: 'Transport',
      aiSuggestedCategory: 'Transport',
      department: 'Campus & Fleet Transit',
      location: 'South Transit Bay',
      incidentDate: '2026-11-05',
      priority: 'High',
      status: 'In Progress',
      submittedById: user3.id,
      submittedByName: user3.name,
      submittedByEmail: user3.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 76,
      sentimentSignals: ['wait', 'bypassed'],
      affectedPeopleCount: 20,
      requiresImmediateAttention: true,
      isOverdue: true,
      escalated: true,
      escalationLevel: 1,
      escalationHistory: [
        { id: 'ESC-112-1', timestamp: '2026-11-10T09:00:00.000Z', reason: 'Overdue > 72h SLA for High priority', escalatedTo: 'Transit Dispatch Manager', actor: 'Smart Escalation Engine' },
      ],
      reopenCount: 0,
      createdAt: '2026-11-05T18:05:00.000Z',
      updatedAt: '2026-11-07T09:00:00.000Z',
      clusterId: 'CLU-003',
      similarityScore: 91,
      similarComplaintIds: ['GRV-2026-0106', 'GRV-2026-0115'],
      aiRootCauseHypothesis: 'Unbuffered 17:30 shift-change ridership surge on Route 4.',
      aiConfidence: 86,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: true,
      history: [{ id: 'HIS-112-1', timestamp: '2026-11-05T18:05:00.000Z', actorName: user3.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported Route 4 bypass at South Transit Bay.' }],
    },
    {
      id: 'GRV-2026-0113',
      title: 'South Annex Loading Bay reader offline after 19:00',
      description: 'Badge scanner at South Annex Loading Bay stopped authenticating personnel cards after 7 PM, forcing manual security escort.',
      category: 'Security',
      aiSuggestedCategory: 'Security',
      department: 'Physical Security',
      location: 'South Annex Loading Bay',
      incidentDate: '2026-11-11',
      priority: 'High',
      status: 'Resolved',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 59,
      sentimentSignals: ['stopped', 'forcing'],
      affectedPeopleCount: 6,
      requiresImmediateAttention: false,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-11T19:40:00.000Z',
      updatedAt: '2026-11-13T10:00:00.000Z',
      resolvedAt: '2026-11-13T10:00:00.000Z',
      resolutionNotes: 'Replaced reader firmware and marked controller firmware patch PA-004 implemented.',
      clusterId: 'CLU-004',
      similarityScore: 86,
      similarComplaintIds: ['GRV-2026-0108', 'GRV-2026-0116'],
      aiRootCauseHypothesis: 'PoE power brownout causing reader desync.',
      aiConfidence: 79,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: true,
      history: [{ id: 'HIS-113-1', timestamp: '2026-11-11T19:40:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Badge reader offline after 19:00.' }],
    },
    {
      id: 'GRV-2026-0114',
      title: 'North Wing Floor 2 humidity & warm air return',
      description: 'Airflow dropped again in Rooms 204–208 of North Wing Floor 2; ambient temperature climbed to 27.5°C during afternoon sessions.',
      category: 'Infrastructure',
      aiSuggestedCategory: 'Infrastructure',
      department: 'Facilities & Engineering',
      location: 'North Wing - Floor 2',
      incidentDate: '2026-11-14',
      priority: 'High',
      status: 'Under Prevention',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 74,
      sentimentSignals: ['again', 'dropped'],
      affectedPeopleCount: 16,
      requiresImmediateAttention: true,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-14T15:10:00.000Z',
      updatedAt: '2026-11-16T11:00:00.000Z',
      clusterId: 'CLU-001',
      similarityScore: 90,
      similarComplaintIds: ['GRV-2026-0101', 'GRV-2026-0117'],
      aiRootCauseHypothesis: 'Recurring VAV actuator stall prior to hardware replacement completion.',
      aiConfidence: 94,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[0].rootCauseStatement,
      isRepeatComplaint: true,
      history: [
        { id: 'HIS-114-1', timestamp: '2026-07-14T15:10:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered', note: 'Recurrence in North Wing Floor 2.' },
        { id: 'HIS-114-2', timestamp: '2026-11-16T11:00:00.000Z', actorName: adminUser.name, actorRole: 'admin', action: 'Assigned to Under Prevention', note: 'Linked to active actuator retrofit schedule PA-001.' },
      ],
    },
    {
      id: 'GRV-2026-0115',
      title: 'Route 4 shuttle overcrowding & 20-minute evening delay',
      description: 'Evening Route 4 departure at West Gate Hub left 15+ employees stranded on the curb due to zero overflow bus coverage.',
      category: 'Transport',
      aiSuggestedCategory: 'Transport',
      department: 'Campus & Fleet Transit',
      location: 'West Gate Hub',
      incidentDate: '2026-11-19',
      priority: 'High',
      status: 'Pending',
      submittedById: user3.id,
      submittedByName: user3.name,
      submittedByEmail: user3.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 84,
      sentimentSignals: ['stranded', 'overcrowding'],
      affectedPeopleCount: 15,
      requiresImmediateAttention: true,
      isOverdue: true,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-19T17:55:00.000Z',
      updatedAt: '2026-11-19T17:55:00.000Z',
      clusterId: 'CLU-003',
      similarityScore: 93,
      similarComplaintIds: ['GRV-2026-0106', 'GRV-2026-0112'],
      aiRootCauseHypothesis: '17:30 shift-change ridership exceeds single-coach Route 4 capacity.',
      aiConfidence: 85,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: true,
      history: [{ id: 'HIS-115-1', timestamp: '2026-11-19T17:55:00.000Z', actorName: user3.name, actorRole: 'user', action: 'Complaint Registered', note: 'Submitted West Gate shuttle overcrowding report.' }],
    },
    {
      id: 'GRV-2026-0116',
      title: 'South Annex Entry badge access failed again after firmware update',
      description: 'Despite the firmware patch earlier this month, South Annex Entry door rejected valid night-shift badges around 20:15 yesterday.',
      category: 'Security',
      aiSuggestedCategory: 'Security',
      department: 'Physical Security',
      location: 'South Annex Entry',
      incidentDate: '2026-11-24',
      priority: 'Critical',
      status: 'In Progress',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: true,
      trackingCode: 'TRK-849210',
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 88,
      sentimentSignals: ['failed', 'again', 'rejected'],
      affectedPeopleCount: 12,
      requiresImmediateAttention: true,
      isOverdue: true,
      escalated: true,
      escalationLevel: 2,
      escalationHistory: [
        { id: 'ESC-116-1', timestamp: '2026-11-26T09:00:00.000Z', reason: 'Critical post-fix security recurrence', escalatedTo: 'Physical Security Director', actor: 'Smart Escalation Engine' },
      ],
      reopenCount: 1,
      createdAt: '2026-11-25T08:30:00.000Z',
      updatedAt: '2026-11-26T09:00:00.000Z',
      clusterId: 'CLU-004',
      similarityScore: 92,
      similarComplaintIds: ['GRV-2026-0108', 'GRV-2026-0113'],
      aiRootCauseHypothesis: 'Electrical PoE voltage sag persists independently of controller firmware.',
      aiConfidence: 82,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: true,
      history: [
        { id: 'HIS-116-1', timestamp: '2026-11-25T08:30:00.000Z', actorName: 'Confidential Reporter', actorRole: 'user', action: 'Confidential Complaint Registered', note: 'Flagged post-patch badge failure at South Annex.' },
        { id: 'HIS-116-2', timestamp: '2026-11-25T08:31:00.000Z', actorName: 'Intelligence Engine', actorRole: 'system', action: 'Post-Action Recurrence Detected', note: 'Issue recurred after PA-004 was marked Implemented. Escalated to Critical.' },
      ],
    },
    {
      id: 'GRV-2026-0117',
      title: 'North Wing Floor 3 VAV vents blowing warm air',
      description: 'Temperature hit 28.4°C in North Wing Floor 3 Seminar Room during afternoon review. Damper telemetry appears stuck.',
      category: 'Infrastructure',
      aiSuggestedCategory: 'Infrastructure',
      department: 'Facilities & Engineering',
      location: 'North Wing - Floor 3',
      incidentDate: '2026-11-26',
      priority: 'High',
      status: 'Under Prevention',
      submittedById: user2.id,
      submittedByName: user2.name,
      submittedByEmail: user2.email,
      isAnonymous: false,
      language: 'en',
      sentiment: 'Negative',
      frustrationScore: 73,
      sentimentSignals: ['stuck', 'warm air'],
      affectedPeopleCount: 18,
      requiresImmediateAttention: true,
      isOverdue: false,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-26T15:00:00.000Z',
      updatedAt: '2026-11-27T10:20:00.000Z',
      clusterId: 'CLU-001',
      similarityScore: 94,
      similarComplaintIds: ['GRV-2026-0104', 'GRV-2026-0114'],
      aiRootCauseHypothesis: 'Actuator replacement pending completion in Zone 3C.',
      aiConfidence: 95,
      analysisSource: 'admin_verified',
      verifiedRootCause: clusters[0].rootCauseStatement,
      isRepeatComplaint: true,
      history: [{ id: 'HIS-117-1', timestamp: '2026-11-26T15:00:00.000Z', actorName: user2.name, actorRole: 'user', action: 'Complaint Registered', note: 'Reported warm airflow in Floor 3 Seminar Room.' }],
    },
    {
      id: 'GRV-2026-0118',
      title: 'वेस्ट गेट हब पर रूट 4 शटल बार-बार छूट रही है (Route 4 Evening Shuttle Missed)',
      description: 'शाम 17:35 बजे वेस्ट गेट हब पर रूट 4 की दो लगातार बसें बिना रुके निकल गईं। सभी कर्मचारी परेशान हैं।',
      category: 'Transport',
      aiSuggestedCategory: 'Transport',
      department: 'Campus & Fleet Transit',
      location: 'West Gate Hub',
      incidentDate: '2026-11-28',
      priority: 'High',
      status: 'Pending',
      submittedById: user1.id,
      submittedByName: user1.name,
      submittedByEmail: user1.email,
      isAnonymous: false,
      language: 'hi',
      translatedSummary:
        'Two consecutive Route 4 evening shuttles bypassed West Gate Hub at 17:35 without stopping; multiple staff members are stranded.',
      sentiment: 'Negative',
      frustrationScore: 81,
      sentimentSignals: ['repeated', 'missed', 'stranded'],
      affectedPeopleCount: 24,
      requiresImmediateAttention: true,
      isOverdue: true,
      escalated: false,
      escalationLevel: 0,
      escalationHistory: [],
      reopenCount: 0,
      createdAt: '2026-11-28T18:10:00.000Z',
      updatedAt: '2026-11-28T18:10:00.000Z',
      clusterId: 'CLU-003',
      similarityScore: 95,
      similarComplaintIds: ['GRV-2026-0106', 'GRV-2026-0115'],
      aiRootCauseHypothesis: 'Route 4 peak capacity mismatch at 17:30 shift change.',
      aiConfidence: 87,
      analysisSource: 'gemini_ai',
      isRepeatComplaint: true,
      history: [{ id: 'HIS-118-1', timestamp: '2026-11-28T18:10:00.000Z', actorName: user1.name, actorRole: 'user', action: 'Complaint Registered (Hindi)', note: 'Submitted missed Route 4 pickup report in Hindi.' }],
    },
  ];

  const preventiveActions: PreventiveAction[] = [
    {
      id: 'PA-001',
      clusterId: 'CLU-001',
      clusterTitle: 'North Wing HVAC Chiller & Airflow Oscillations',
      title: 'Replace 14 Pneumatic VAV Damper Actuators with Digital Feedback Units',
      description: 'Decommission aging pneumatic dampers across North Wing Floors 2–3 and install closed-loop digital actuators integrated into the BMS drift alert stream.',
      department: 'Facilities & Engineering',
      ownerName: 'R. Kowalski (Lead HVAC Engineer)',
      status: 'In Progress',
      priority: 'High',
      targetDate: '2026-12-12',
      preActionComplaints: 5,
      postActionComplaints: 1,
      effectivenessRate: 80,
      recurrenceDetectedAfterAction: false,
      createdAt: '2026-10-19T09:00:00.000Z',
      updatedAt: '2026-11-27T11:00:00.000Z',
    },
    {
      id: 'PA-002',
      clusterId: 'CLU-002',
      clusterTitle: 'SSO Token Timeout & Portal Session Drops',
      title: 'Standardize Reverse Proxy Keep-Alive (300s) & Silent JWT Pre-Refresh',
      description: 'Updated Nginx ingress idle timeouts across all portal endpoints and rolled out background token renewal 120 seconds ahead of expiry.',
      department: 'IT & Network Systems',
      ownerName: 'S. Patel (Platform Infrastructure Lead)',
      status: 'Implemented',
      priority: 'High',
      targetDate: '2026-09-30',
      implementedAt: '2026-09-25T16:00:00.000Z',
      preActionComplaints: 4,
      postActionComplaints: 0,
      effectivenessRate: 100,
      recurrenceDetectedAfterAction: false,
      createdAt: '2026-09-20T10:00:00.000Z',
      updatedAt: '2026-11-12T15:00:00.000Z',
    },
    {
      id: 'PA-003',
      clusterId: 'CLU-003',
      clusterTitle: 'Route 4 Evening Shuttle Bottleneck & Missed Stops',
      title: 'Deploy Express Relief Coach on Route 4 (17:15–18:15 Peak Window)',
      description: 'Add one dedicated overflow shuttle starting directly from West Gate Hub at 17:30 and South Transit Bay at 17:42 Tuesday through Thursday.',
      department: 'Campus & Fleet Transit',
      ownerName: 'D. Morales (Transit Dispatch Manager)',
      status: 'Proposed',
      priority: 'High',
      targetDate: '2026-12-08',
      preActionComplaints: 4,
      postActionComplaints: 0,
      effectivenessRate: 0,
      recurrenceDetectedAfterAction: false,
      createdAt: '2026-11-20T09:30:00.000Z',
      updatedAt: '2026-11-28T18:30:00.000Z',
    },
    {
      id: 'PA-004',
      clusterId: 'CLU-004',
      clusterTitle: 'South Annex Badge Reader Desynchronization',
      title: 'Controller Firmware Patch & Cache Sync Interval Update',
      description: 'Applied vendor firmware v4.2 to South Annex access controllers. Note: Physical PoE power issue was not yet isolated.',
      department: 'Physical Security',
      ownerName: 'K. Thorne (Security Systems Lead)',
      status: 'Ineffective - Recurred',
      priority: 'Critical',
      targetDate: '2026-11-15',
      implementedAt: '2026-11-13T10:00:00.000Z',
      preActionComplaints: 2,
      postActionComplaints: 1,
      effectivenessRate: 25,
      recurrenceDetectedAfterAction: true,
      createdAt: '2026-11-08T14:00:00.000Z',
      updatedAt: '2026-11-25T08:35:00.000Z',
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'NTF-001',
      targetRole: 'admin',
      severity: 'critical',
      title: 'Post-Action Recurrence Detected: CLU-004',
      message: 'Confidential complaint GRV-2026-0116 matched South Annex Badge Reader Desynchronization after PA-004 was marked Implemented.',
      relatedId: 'CLU-004',
      read: false,
      createdAt: '2026-11-25T08:31:00.000Z',
    },
    {
      id: 'NTF-002',
      targetRole: 'admin',
      severity: 'warning',
      title: 'Recurrence Threshold Reached: Route 4 Shuttle',
      message: 'Cluster CLU-003 has accumulated 4 similar complaints within 30 days. Preventive action PA-003 awaits approval.',
      relatedId: 'CLU-003',
      read: false,
      createdAt: '2026-11-28T18:12:00.000Z',
    },
    {
      id: 'NTF-003',
      userId: user1.id,
      targetRole: 'user',
      severity: 'info',
      title: 'Your grievance GRV-2026-0114 is Under Prevention',
      message: 'Linked to verified root cause CLU-001. Hardware actuator retrofit PA-001 is currently in progress.',
      relatedId: 'GRV-2026-0114',
      read: false,
      createdAt: '2026-11-16T11:05:00.000Z',
    },
    {
      id: 'NTF-004',
      userId: user1.id,
      targetRole: 'user',
      severity: 'resolved',
      title: 'Please rate resolution for GRV-2026-0108',
      message: 'South Annex main badge reader report was marked Resolved. Share feedback or reopen if the issue reappeared.',
      relatedId: 'GRV-2026-0108',
      read: false,
      createdAt: '2026-11-20T09:00:00.000Z',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-001',
      timestamp: '2026-10-18T14:20:00.000Z',
      actorId: adminUser.id,
      actorName: adminUser.name,
      actorRole: 'admin',
      action: 'Verified Root Cause Cluster',
      targetType: 'cluster',
      targetId: 'CLU-001',
      details: 'Confirmed VAV actuator failure root cause across 5 North Wing complaints.',
    },
    {
      id: 'AUD-002',
      timestamp: '2026-11-13T10:00:00.000Z',
      actorId: adminUser.id,
      actorName: adminUser.name,
      actorRole: 'admin',
      action: 'Updated Preventive Action Status',
      targetType: 'prevention',
      targetId: 'PA-004',
      details: 'Marked South Annex controller firmware patch as Implemented.',
    },
    {
      id: 'AUD-003',
      timestamp: '2026-11-26T09:00:00.000Z',
      actorId: 'system',
      actorName: 'Smart Escalation Engine',
      actorRole: 'system',
      action: 'Escalated Critical Recurrence',
      targetType: 'escalation',
      targetId: 'GRV-2026-0116',
      details: 'Escalated confidential South Annex badge failure to Physical Security Director.',
    },
  ];

  return {
    users: [adminUser, user1, user2, user3],
    complaints: baseComplaints,
    clusters,
    preventiveActions,
    notifications,
    auditLogs,
    sequenceCounter: 118,
  };
}

let cachedDb: GrievanceDatabase | null = null;

export function getDb(): GrievanceDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as GrievanceDatabase;
      // Backfill new GRIP fields cleanly if upgrading from earlier store
      parsed.complaints = parsed.complaints.map((c) => ({
        ...c,
        isAnonymous: c.isAnonymous ?? false,
        language: c.language ?? 'en',
        sentiment: c.sentiment ?? 'Negative',
        frustrationScore: c.frustrationScore ?? 55,
        sentimentSignals: c.sentimentSignals ?? ['reported'],
        affectedPeopleCount: c.affectedPeopleCount ?? 1,
        requiresImmediateAttention: c.requiresImmediateAttention ?? c.priority === 'Critical',
        isOverdue: c.isOverdue ?? false,
        escalated: c.escalated ?? false,
        escalationLevel: c.escalationLevel ?? 0,
        escalationHistory: c.escalationHistory ?? [],
        reopenCount: c.reopenCount ?? 0,
      }));
      cachedDb = parsed;
      return cachedDb;
    } catch (err) {
      console.warn('Could not parse existing DB file, re-seeding:', err);
    }
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: GrievanceDatabase): void {
  cachedDb = db;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    createdAt: u.createdAt,
  };
}

export function sanitizeComplaintForViewer(
  c: Complaint,
  viewerUserId: string,
  viewerRole: 'user' | 'admin'
): Complaint {
  const isOwner = c.submittedById === viewerUserId;
  if (!c.isAnonymous) {
    return c;
  }
  if (isOwner) {
    return c;
  }
  // Hide personal identity and private tracking code on confidential submissions
  return {
    ...c,
    submittedById: 'CONFIDENTIAL',
    submittedByName: 'Confidential Reporter',
    submittedByEmail: 'protected@confidential',
    trackingCode: undefined,
  };
}

export function createNextComplaintId(db: GrievanceDatabase): string {
  db.sequenceCounter += 1;
  return `GRV-2026-${String(db.sequenceCounter).padStart(4, '0')}`;
}

export function createNextClusterId(db: GrievanceDatabase): string {
  return `CLU-${String(db.clusters.length + 1).padStart(3, '0')}`;
}

export function createNextPreventionId(db: GrievanceDatabase): string {
  return `PA-${String(db.preventiveActions.length + 1).padStart(3, '0')}`;
}

export function addAuditLog(
  db: GrievanceDatabase,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): void {
  db.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.auditLogs.length > 250) {
    db.auditLogs = db.auditLogs.slice(0, 250);
  }
}

export function addNotification(
  db: GrievanceDatabase,
  item: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
): void {
  db.notifications.unshift({
    id: `NTF-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    createdAt: new Date().toISOString(),
    read: false,
    ...item,
  });
  if (db.notifications.length > 150) {
    db.notifications = db.notifications.slice(0, 150);
  }
}

export function runEscalationSweep(
  db: GrievanceDatabase,
  actorName: string
): { newlyEscalatedCount: number; overdueCount: number } {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let newlyEscalatedCount = 0;
  let overdueCount = 0;

  for (const c of db.complaints) {
    if (c.status === 'Resolved') {
      c.isOverdue = false;
      continue;
    }
    const ageHours = (nowMs - new Date(c.createdAt).getTime()) / (1000 * 60 * 60);
    const slaHours =
      c.priority === 'Critical' ? 24 : c.priority === 'High' ? 72 : 168;

    if (ageHours > slaHours) {
      c.isOverdue = true;
      overdueCount += 1;

      if (!c.escalated || (c.priority === 'Critical' && c.escalationLevel < 2)) {
        c.escalated = true;
        c.escalationLevel = Math.min(3, c.escalationLevel + 1);
        const reason =
          c.priority === 'Critical'
            ? `Unresolved Critical grievance exceeded ${slaHours}h SLA (${Math.round(ageHours)}h open).`
            : `Overdue ${c.priority} priority grievance exceeded ${slaHours}h SLA (${Math.round(ageHours)}h open).`;
        const escalatedTo = `${c.department} Head`;

        c.escalationHistory.push({
          id: `ESC-${Date.now().toString(36)}-${c.escalationLevel}`,
          timestamp: nowIso,
          reason,
          escalatedTo,
          actor: actorName,
        });
        c.history.push({
          id: `HIS-${Date.now().toString(36)}-ESC`,
          timestamp: nowIso,
          actorName,
          actorRole: 'system',
          action: `Escalated (Level ${c.escalationLevel})`,
          note: `${reason} Assigned to ${escalatedTo}.`,
        });

        addNotification(db, {
          targetRole: 'admin',
          severity: 'critical',
          title: `SLA Escalation L${c.escalationLevel}: ${c.id}`,
          message: `${c.title} — ${reason}`,
          relatedId: c.id,
        });
        addAuditLog(db, {
          actorId: 'system',
          actorName,
          actorRole: 'system',
          action: 'Auto-Escalated Overdue Grievance',
          targetType: 'escalation',
          targetId: c.id,
          details: reason,
        });
        newlyEscalatedCount += 1;
      }
    }
  }

  if (newlyEscalatedCount > 0) {
    saveDb(db);
  }
  return { newlyEscalatedCount, overdueCount };
}

export function computeAnalytics(
  db: GrievanceDatabase,
  heatmapDeptFilter = 'All',
  heatmapCatFilter = 'All'
): AnalyticsSummary {
  const complaints = db.complaints;
  const totalComplaints = complaints.length;
  const resolvedList = complaints.filter((c) => c.status === 'Resolved');
  const resolvedComplaints = resolvedList.length;
  const pendingComplaints = complaints.filter((c) => c.status !== 'Resolved').length;
  const criticalComplaints = complaints.filter(
    (c) => c.priority === 'Critical' || c.requiresImmediateAttention
  ).length;
  const repeatedComplaints = complaints.filter((c) => c.isRepeatComplaint || !!c.clusterId).length;
  const repeatRatePercent = totalComplaints
    ? Math.round((repeatedComplaints / totalComplaints) * 100)
    : 0;

  let totalHours = 0;
  let countWithDuration = 0;
  for (const c of resolvedList) {
    if (c.resolvedAt) {
      const diffMs = new Date(c.resolvedAt).getTime() - new Date(c.createdAt).getTime();
      if (diffMs > 0) {
        totalHours += diffMs / (1000 * 60 * 60);
        countWithDuration += 1;
      }
    }
  }
  const avgResolutionHours =
    countWithDuration > 0 ? Math.round((totalHours / countWithDuration) * 10) / 10 : 0;

  const verifiedRootCauses = db.clusters.filter(
    (cl) => cl.verificationStatus === 'admin_verified'
  ).length;
  const activeRecurrenceAlerts = db.clusters.filter((cl) => cl.recurrenceAlert).length;

  const activeOrDoneActions = db.preventiveActions.filter(
    (pa) =>
      pa.status === 'Implemented' ||
      pa.status === 'Monitoring' ||
      pa.status === 'In Progress' ||
      pa.status === 'Ineffective - Recurred'
  );
  const overallPreventionEffectiveness = activeOrDoneActions.length
    ? Math.round(
        activeOrDoneActions.reduce((acc, pa) => acc + pa.effectivenessRate, 0) /
          activeOrDoneActions.length
      )
    : 0;

  const overdueComplaints = complaints.filter((c) => c.isOverdue && c.status !== 'Resolved').length;
  const escalatedComplaints = complaints.filter((c) => c.escalated && c.status !== 'Resolved').length;

  const rated = complaints.filter((c) => Boolean(c.feedback));
  const userSatisfactionScore = rated.length
    ? Math.round((rated.reduce((s, c) => s + (c.feedback?.rating ?? 0), 0) / rated.length) * 10) / 10
    : 0;
  const satisfactionPercent = rated.length
    ? Math.round((rated.filter((c) => (c.feedback?.rating ?? 0) >= 4).length / rated.length) * 100)
    : 0;

  // Sentiment Breakdown
  const negative = complaints.filter((c) => c.sentiment === 'Negative').length;
  const neutral = complaints.filter((c) => c.sentiment === 'Neutral').length;
  const positive = complaints.filter((c) => c.sentiment === 'Positive').length;
  const avgFrustration = totalComplaints
    ? Math.round(complaints.reduce((s, c) => s + c.frustrationScore, 0) / totalComplaints)
    : 0;

  // Monthly Trends
  const monthMap = new Map<string, { total: number; repeated: number; resolved: number }>();
  const sortedComplaints = [...complaints].sort((a, b) =>
    a.incidentDate.localeCompare(b.incidentDate)
  );
  for (const c of sortedComplaints) {
    const monthKey = c.incidentDate.slice(0, 7);
    const curr = monthMap.get(monthKey) ?? { total: 0, repeated: 0, resolved: 0 };
    curr.total += 1;
    if (c.isRepeatComplaint) curr.repeated += 1;
    if (c.status === 'Resolved') curr.resolved += 1;
    monthMap.set(monthKey, curr);
  }
  const monthlyTrends = Array.from(monthMap.entries()).map(([month, v]) => ({
    month,
    ...v,
  }));

  // Department Distribution & Fair Scorecard
  const deptMap = new Map<
    string,
    { total: number; resolved: number; pending: number; repeated: number; hoursSum: number; hoursCount: number }
  >();
  for (const c of complaints) {
    const curr = deptMap.get(c.department) ?? {
      total: 0,
      resolved: 0,
      pending: 0,
      repeated: 0,
      hoursSum: 0,
      hoursCount: 0,
    };
    curr.total += 1;
    if (c.status === 'Resolved') {
      curr.resolved += 1;
      if (c.resolvedAt) {
        const hrs = (new Date(c.resolvedAt).getTime() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60);
        if (hrs > 0) {
          curr.hoursSum += hrs;
          curr.hoursCount += 1;
        }
      }
    } else {
      curr.pending += 1;
    }
    if (c.isRepeatComplaint || c.clusterId) curr.repeated += 1;
    deptMap.set(c.department, curr);
  }

  const departmentDistribution = Array.from(deptMap.entries()).map(([department, d]) => ({
    department,
    total: d.total,
    resolved: d.resolved,
    pending: d.pending,
    repeated: d.repeated,
    avgHours: d.hoursCount ? Math.round((d.hoursSum / d.hoursCount) * 10) / 10 : 0,
  }));

  const departmentScorecard: DepartmentScorecardRow[] = departmentDistribution.map((d) => {
    const repeatFrequencyPercent = d.total ? Math.round((d.repeated / d.total) * 100) : 0;
    const deptActions = db.preventiveActions.filter((pa) => pa.department === d.department);
    const doneActions = deptActions.filter(
      (pa) => pa.status === 'Implemented' || pa.status === 'Monitoring'
    ).length;
    const preventiveCompletionPercent = deptActions.length
      ? Math.round((doneActions / deptActions.length) * 100)
      : 100;
    const resolutionRate = d.total ? (d.resolved / d.total) * 100 : 100;
    const speedScore = Math.max(0, 100 - d.avgHours);
    const score = Math.round(
      resolutionRate * 0.35 +
        (100 - repeatFrequencyPercent) * 0.3 +
        preventiveCompletionPercent * 0.2 +
        speedScore * 0.15
    );
    return {
      ...d,
      repeatFrequencyPercent,
      preventiveCompletionPercent,
      score: Math.min(100, Math.max(10, score)),
    };
  });

  // Category Distribution
  const catMap = new Map<string, { count: number; repeated: number }>();
  for (const c of complaints) {
    const curr = catMap.get(c.category) ?? { count: 0, repeated: 0 };
    curr.count += 1;
    if (c.isRepeatComplaint || c.clusterId) curr.repeated += 1;
    catMap.set(c.category, curr);
  }
  const categoryDistribution = Array.from(catMap.entries()).map(([category, v]) => ({
    category,
    ...v,
  }));

  // Predictive Complaint Analytics (Explicitly marked as estimates)
  const months = monthlyTrends.map((m) => m.month);
  const latestMonth = months[months.length - 1] ?? '';
  const prevMonth = months[months.length - 2] ?? '';

  const predictiveAnalytics: PredictiveRiskItem[] = categoryDistribution
    .map((cat) => {
      const currentCount = complaints.filter(
        (c) => c.category === cat.category && c.incidentDate.startsWith(latestMonth)
      ).length;
      const previousCount = complaints.filter(
        (c) => c.category === cat.category && c.incidentDate.startsWith(prevMonth)
      ).length;

      const growthPercent =
        previousCount > 0
          ? Math.round(((currentCount - previousCount) / previousCount) * 100)
          : currentCount > 0
          ? 100
          : 0;

      const catClusters = db.clusters.filter((cl) => cl.category === cat.category);
      const hasAlert = catClusters.some((cl) => cl.recurrenceAlert);
      const repeatShare = cat.count ? cat.repeated / cat.count : 0;

      let prob = Math.round(repeatShare * 55 + (growthPercent > 0 ? 20 : 5) + (hasAlert ? 22 : 0));
      prob = Math.min(92, Math.max(12, prob));

      const estimatedRiskLevel: PredictiveRiskItem['estimatedRiskLevel'] =
        prob >= 75 ? 'High Risk' : prob >= 55 ? 'Elevated' : prob >= 35 ? 'Moderate' : 'Low';

      const earlyWarning =
        estimatedRiskLevel === 'High Risk'
          ? `Rising repeat concentration in ${cat.category}; preventive rollout recommended before next cycle.`
          : estimatedRiskLevel === 'Elevated'
          ? `Moderate recurrence velocity detected; verify open cluster root causes.`
          : `Stable trajectory under current controls.`;

      return {
        category: cat.category,
        currentCount,
        previousCount,
        growthPercent,
        estimatedRiskLevel,
        estimatedRecurrenceProbability: prob,
        earlyWarning,
        isEstimate: true as const,
      };
    })
    .sort((a, b) => b.estimatedRecurrenceProbability - a.estimatedRecurrenceProbability);

  // Top Root Cause Frequency
  const rootCauseFrequency = db.clusters
    .map((cl) => ({
      clusterId: cl.id,
      title: cl.title,
      count: cl.complaintIds.length,
      verified: cl.verificationStatus === 'admin_verified',
      confidence: cl.confidence,
    }))
    .sort((a, b) => b.count - a.count);

  const preventionEffectivenessSeries = db.preventiveActions.map((pa) => ({
    actionTitle: pa.title.length > 32 ? `${pa.title.slice(0, 30)}…` : pa.title,
    beforeCount: pa.preActionComplaints,
    afterCount: pa.postActionComplaints,
    reductionPercent: pa.effectivenessRate,
  }));

  // Filtered Heatmap (Department & Category)
  const categories: ComplaintCategory[] = [
    'Infrastructure',
    'Technical Issues',
    'Transport',
    'Security',
    'Administration',
    'Other',
  ];
  const locMap = new Map<string, Record<ComplaintCategory, number>>();
  for (const c of complaints) {
    if (heatmapDeptFilter !== 'All' && c.department !== heatmapDeptFilter) continue;
    if (heatmapCatFilter !== 'All' && c.category !== heatmapCatFilter) continue;
    const loc = c.location || 'Unspecified';
    if (!locMap.has(loc)) {
      locMap.set(loc, {
        Infrastructure: 0,
        'Technical Issues': 0,
        Transport: 0,
        Security: 0,
        Administration: 0,
        Other: 0,
      });
    }
    const row = locMap.get(loc)!;
    row[c.category] = (row[c.category] ?? 0) + 1;
  }
  const heatmapData = Array.from(locMap.entries())
    .map(([location, cats]) => ({
      location,
      categories: cats,
      total: categories.reduce((s, cat) => s + (cats[cat] || 0), 0),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    kpis: {
      totalComplaints,
      resolvedComplaints,
      pendingComplaints,
      criticalComplaints,
      repeatedComplaints,
      repeatRatePercent,
      avgResolutionHours,
      verifiedRootCauses,
      activeRecurrenceAlerts,
      overallPreventionEffectiveness,
      overdueComplaints,
      escalatedComplaints,
      userSatisfactionScore,
      satisfactionPercent,
      feedbackCount: rated.length,
    },
    sentimentBreakdown: {
      negative,
      neutral,
      positive,
      avgFrustration,
    },
    monthlyTrends,
    departmentDistribution,
    departmentScorecard,
    categoryDistribution,
    rootCauseFrequency,
    preventionEffectivenessSeries,
    predictiveAnalytics,
    heatmapData,
  };
}
