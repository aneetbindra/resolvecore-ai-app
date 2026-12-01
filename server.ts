import dotenv from 'dotenv';
dotenv.config();

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createRateLimiter,
  createSessionToken,
  hashPassword,
  requireAdmin,
  requireAuth,
  timingSafeEqualStrings,
  verifyPassword,
} from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import {
  UPLOAD_DIR,
  addAuditLog,
  addNotification,
  computeAnalytics,
  createNextClusterId,
  createNextComplaintId,
  createNextPreventionId,
  getDb,
  resetSeedDatabase,
  runEscalationSweep,
  sanitizeComplaintForViewer,
  saveDb,
  toPublicUser,
} from './server/db.ts';
import {
  analyzeComplaintWithIntelligence,
  answerIntelligenceQuestion,
  findSimilarComplaints,
} from './server/ai.ts';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintPriority,
  ComplaintStatus,
  PreventionStatus,
  RootCauseCluster,
  SupportingAttachment,
} from './src/types.ts';

const PORT = 3000;

const ALLOWED_ATTACHMENT_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
};

const SAFE_ID_REGEX = /^[A-Za-z0-9-]{2,40}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isSafeIdParam(id: string | undefined): boolean {
  return typeof id === 'string' && SAFE_ID_REGEX.test(id);
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.path.startsWith('/api/auth') || req.path === '/api/complaints/track') {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.use(express.json({ limit: '5mb' }));

  const authRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    message: 'Too many authentication attempts. Please wait a minute and try again.',
  });

  const trackRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
    message: 'Too many confidential lookup attempts. Please wait a minute and try again.',
  });

  app.param('id', (req: Request, res: Response, next: NextFunction, value: string) => {
    if (!isSafeIdParam(value)) {
      res.status(400).json({ error: 'Invalid resource identifier format.' });
      return;
    }
    next();
  });

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Public aggregate summary for Landing Page (non-PII)
app.get('/api/public/summary', (_req: Request, res: Response) => {
  const db = getDb();
  const analytics = computeAnalytics(db);
  res.json({
    totalComplaints: analytics.kpis.totalComplaints,
    resolvedComplaints: analytics.kpis.resolvedComplaints,
    verifiedRootCauses: analytics.kpis.verifiedRootCauses,
    overallPreventionEffectiveness: analytics.kpis.overallPreventionEffectiveness,
    avgResolutionHours: analytics.kpis.avgResolutionHours,
    activeClustersCount: db.clusters.length,
    repeatRatePercent: analytics.kpis.repeatRatePercent,
    userSatisfactionScore: analytics.kpis.userSatisfactionScore,
    crossRelationshipsCount: analytics.crossRelationships.length,
    aiMode: analytics.aiMode,
  });
});

// Secure Confidential Tracking by Reference ID + Tracking Code (zero PII)
app.post('/api/complaints/track', trackRateLimiter, (req: Request, res: Response) => {
  const { complaintId, trackingCode } = req.body as {
    complaintId?: string;
    trackingCode?: string;
  };
  const cleanId = (complaintId ?? '').trim().toUpperCase();
  const cleanCode = (trackingCode ?? '').trim().toUpperCase();

  if (!cleanId || !cleanCode) {
    res.status(400).json({ error: 'Complaint Reference ID and Confidential Tracking Code are required.' });
    return;
  }

  const db = getDb();
  const found = db.complaints.find(
    (c) => c.id.toUpperCase() === cleanId && (c.trackingCode ?? '').toUpperCase() === cleanCode
  );
  if (!found) {
    res.status(404).json({ error: 'No matching complaint found for that Reference ID and Tracking Code.' });
    return;
  }

  res.json({
    id: found.id,
    title: found.title,
    category: found.category,
    department: found.department,
    location: found.location,
    priority: found.priority,
    status: found.status,
    incidentDate: found.incidentDate,
    clusterId: found.clusterId,
    resolutionNotes: found.resolutionNotes,
    reopenCount: found.reopenCount,
    history: found.history.map((h) => ({
      ...h,
      actorName: h.actorRole === 'user' && found.isAnonymous ? 'Confidential Reporter' : h.actorName,
    })),
  });
});

// Authentication routes
app.post('/api/auth/register', authRateLimiter, (req: Request, res: Response) => {
  const { name, email, password, department, role, adminAccessCode } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    department?: string;
    role?: string;
    adminAccessCode?: string;
  };

  const cleanName = (name ?? '').trim();
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';
  const cleanDepartment = (department ?? 'General Operations').trim() || 'General Operations';

  if (cleanName.length < 2 || cleanName.length > 100) {
    res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
    return;
  }
  if (cleanEmail.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (cleanPassword.length < 8 || cleanPassword.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }
  if (cleanDepartment.length > 80) {
    res.status(400).json({ error: 'Department name must not exceed 80 characters.' });
    return;
  }

  const db = getDb();
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let assignedRole: 'user' | 'admin' = 'user';
  if (role === 'admin') {
    const configuredCode = process.env.ADMIN_ACCESS_CODE?.trim();
    if (!configuredCode) {
      res.status(403).json({
        error:
          'Self-service administrator registration requires ADMIN_ACCESS_CODE to be configured on the server.',
      });
      return;
    }
    if (!adminAccessCode || !timingSafeEqualStrings(adminAccessCode.trim(), configuredCode)) {
      res.status(403).json({ error: 'Invalid administrator access code.' });
      return;
    }
    assignedRole = 'admin';
  }

  const newUser = {
    id: `USR-${Date.now().toString(36).toUpperCase()}`,
    name: cleanName,
    email: cleanEmail,
    role: assignedRole,
    department: cleanDepartment,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(cleanPassword),
  };

  db.users.push(newUser);
  addAuditLog(db, {
    actorId: newUser.id,
    actorName: newUser.name,
    actorRole: newUser.role,
    action: 'User Registered',
    targetType: 'auth',
    targetId: newUser.id,
    details: `Registered ${newUser.role} account (${newUser.email}).`,
  });
  saveDb(db);

  const token = createSessionToken({
    userId: newUser.id,
    email: newUser.email,
    name: newUser.name,
    role: newUser.role,
  });

  res.status(201).json({
    token,
    user: toPublicUser(newUser),
  });
});

app.post('/api/auth/login', authRateLimiter, (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const cleanEmail = (email ?? '').trim().toLowerCase();
  const cleanPassword = password ?? '';

  if (!cleanEmail || !cleanPassword) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const found = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!found || !verifyPassword(cleanPassword, found.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = createSessionToken({
    userId: found.id,
    email: found.email,
    name: found.name,
    role: found.role,
  });

  res.json({
    token,
    user: toPublicUser(found),
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const found = db.users.find((u) => u.id === req.authUser?.userId);
  if (!found) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: toPublicUser(found) });
});

// Pre-submit AI/Rule-Based Intelligence Check (Priority, Sentiment, Translation, Duplicate Detection)
app.post('/api/complaints/analyze', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, location, incidentDate, category, department, language, affectedPeopleCount } =
    req.body as {
      title?: string;
      description?: string;
      location?: string;
      incidentDate?: string;
      category?: string;
      department?: string;
      language?: ComplaintLanguage;
      affectedPeopleCount?: number;
    };

  if (!title?.trim() && !description?.trim()) {
    res.status(400).json({ error: 'Provide a complaint title or description to analyze.' });
    return;
  }

  const db = getDb();
  const analysis = await analyzeComplaintWithIntelligence(
    {
      title: (title ?? '').trim(),
      description: (description ?? '').trim(),
      location: (location ?? '').trim(),
      incidentDate,
      category,
      department,
      language,
      affectedPeopleCount,
    },
    db.complaints,
    db.clusters
  );

  res.json(analysis);
});

// List complaints with server-side pagination and confidential PII masking
app.get('/api/complaints', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const isAdmin = req.authUser?.role === 'admin';

  let list = isAdmin
    ? [...db.complaints]
    : db.complaints.filter((c) => c.submittedById === req.authUser?.userId);

  const {
    category,
    status,
    priority,
    department,
    sentiment,
    search,
    dateFrom,
    dateTo,
    page,
    limit,
  } = req.query as Record<string, string | undefined>;

  if (category && category !== 'All') list = list.filter((c) => c.category === category);
  if (status && status !== 'All') list = list.filter((c) => c.status === status);
  if (priority && priority !== 'All') list = list.filter((c) => c.priority === priority);
  if (department && department !== 'All') list = list.filter((c) => c.department === department);
  if (sentiment && sentiment !== 'All') list = list.filter((c) => c.sentiment === sentiment);
  if (dateFrom) list = list.filter((c) => c.incidentDate >= dateFrom);
  if (dateTo) list = list.filter((c) => c.incidentDate <= dateTo);

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        (!c.isAnonymous && c.submittedByName.toLowerCase().includes(q))
    );
  }

  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalCount = list.length;
  const pageNum = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit ?? '50', 10) || 50));
  const totalPages = Math.max(1, Math.ceil(totalCount / limitNum));
  const start = (pageNum - 1) * limitNum;
  const paged = list
    .slice(start, start + limitNum)
    .map((c) => sanitizeComplaintForViewer(c, req.authUser!.userId, req.authUser!.role));

  res.json({
    complaints: paged,
    totalCount,
    page: pageNum,
    limit: limitNum,
    totalPages,
  });
});

// Register new complaint with secure file upload, confidential tracking, priority, sentiment & clustering
app.post('/api/complaints', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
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
  } = req.body as {
    title?: string;
    description?: string;
    category?: string;
    department?: string;
    location?: string;
    incidentDate?: string;
    priority?: string;
    isAnonymous?: boolean;
    language?: ComplaintLanguage;
    affectedPeopleCount?: number;
    attachment?: {
      name: string;
      size: number;
      type: string;
      dataBase64?: string;
      compressed?: boolean;
    };
  };

  const cleanTitle = (title ?? '').trim();
  const cleanDescription = (description ?? '').trim();
  const cleanLocation = (location ?? '').trim();
  const cleanDate = (incidentDate ?? new Date().toISOString().slice(0, 10)).trim();

  if (cleanTitle.length < 5 || cleanTitle.length > 200) {
    res.status(400).json({ error: 'Complaint title must be between 5 and 200 characters.' });
    return;
  }
  if (cleanDescription.length < 15 || cleanDescription.length > 4000) {
    res.status(400).json({ error: 'Complaint description must be between 15 and 4000 characters.' });
    return;
  }
  if (!cleanLocation || cleanLocation.length > 150) {
    res.status(400).json({ error: 'Location is required and must not exceed 150 characters.' });
    return;
  }
  if (!ISO_DATE_REGEX.test(cleanDate)) {
    res.status(400).json({ error: 'Incident date must use YYYY-MM-DD format.' });
    return;
  }

  // Validate and persist attachment outside frontend bundle
  let storedAttachment: SupportingAttachment | undefined;
  if (attachment && attachment.name) {
    const ext = ALLOWED_ATTACHMENT_MIME[attachment.type];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported attachment type. Allowed: JPG, PNG, WEBP, PDF, TXT.' });
      return;
    }
    if (attachment.dataBase64) {
      if (typeof attachment.dataBase64 !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(attachment.dataBase64)) {
        res.status(400).json({ error: 'Attachment payload is not valid base64 data.' });
        return;
      }
      const buf = Buffer.from(attachment.dataBase64, 'base64');
      if (buf.length > 2 * 1024 * 1024) {
        res.status(400).json({ error: 'Attachment size exceeds 2 MB limit.' });
        return;
      }
      if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const storageId = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, storageId);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid attachment storage path.' });
        return;
      }
      fs.writeFileSync(targetPath, buf);
      storedAttachment = {
        name: String(attachment.name).slice(0, 120),
        size: buf.length,
        type: attachment.type,
        storageId,
        compressed: Boolean(attachment.compressed),
      };
    }
  }

  const db = getDb();
  const analysis = await analyzeComplaintWithIntelligence(
    {
      title: cleanTitle,
      description: cleanDescription,
      location: cleanLocation,
      incidentDate: cleanDate,
      category,
      department,
      language,
      affectedPeopleCount,
    },
    db.complaints,
    db.clusters
  );

  const validCategories: ComplaintCategory[] = [
    'Infrastructure',
    'Technical Issues',
    'Administration',
    'Transport',
    'Security',
    'Other',
  ];
  const validPriorities: ComplaintPriority[] = ['Critical', 'High', 'Medium', 'Low'];

  const finalCategory: ComplaintCategory =
    category && category !== 'Auto-Detect' && validCategories.includes(category as ComplaintCategory)
      ? (category as ComplaintCategory)
      : analysis.suggestedCategory;

  const finalDepartment =
    department && department !== 'Auto-Assign' && department.trim().length > 0
      ? department.trim()
      : analysis.suggestedDepartment;

  const finalPriority: ComplaintPriority =
    priority && priority !== 'Auto-Prioritize' && validPriorities.includes(priority as ComplaintPriority)
      ? (priority as ComplaintPriority)
      : analysis.suggestedPriority;

  const id = createNextComplaintId(db);
  const now = new Date().toISOString();
  const trackingCode = `TRK-${crypto.randomInt(100000, 999999)}`;

  let assignedClusterId: string | undefined = analysis.matchedCluster?.id;
  let isRepeatComplaint = false;
  const similarityScore: number | undefined = analysis.similarComplaints[0]?.similarityScore;

  if (assignedClusterId) {
    const cluster = db.clusters.find((cl) => cl.id === assignedClusterId);
    if (cluster) {
      isRepeatComplaint = true;
      if (!cluster.complaintIds.includes(id)) cluster.complaintIds.push(id);
      if (cleanLocation && !cluster.affectedLocations.includes(cleanLocation)) {
        cluster.affectedLocations.push(cleanLocation);
      }
      cluster.updatedAt = now;
      if (cluster.complaintIds.length >= 3) {
        cluster.recurrenceAlert = true;
        cluster.recurrenceVelocity = `${cluster.complaintIds.length} linked reports (threshold exceeded)`;
      }

      const relatedActions = db.preventiveActions.filter(
        (pa) =>
          pa.clusterId === cluster.id &&
          (pa.status === 'Implemented' ||
            pa.status === 'Monitoring' ||
            pa.status === 'Verified Effective')
      );
      for (const action of relatedActions) {
        action.postActionComplaints += 1;
        action.recurrenceDetectedAfterAction = true;
        action.status = 'Ineffective - Recurred';
        action.verifiedEffectiveAt = undefined;
        action.verificationNote = `Fix Tracker alerted: ${id} recurred under ${cluster.id} after action closure.`;
        action.effectivenessRate = Math.max(
          10,
          Math.round(
            ((action.preActionComplaints - action.postActionComplaints) /
              Math.max(1, action.preActionComplaints)) *
              100
          )
        );
        action.updatedAt = now;

        addNotification(db, {
          targetRole: 'admin',
          severity: 'critical',
          title: `Post-Action Recurrence Detected: ${cluster.id}`,
          message: `New complaint ${id} matched ${cluster.title} after preventive action ${action.id} was marked Implemented/Verified.`,
          relatedId: cluster.id,
        });
      }
    }
  } else if (analysis.similarComplaints.length > 0 && analysis.similarComplaints[0].similarityScore >= 40) {
    const topMatch = analysis.similarComplaints[0];
    const peerComplaint = db.complaints.find((c) => c.id === topMatch.complaintId);
    const newClusterId = createNextClusterId(db);
    const newCluster: RootCauseCluster = {
      id: newClusterId,
      title: `${finalCategory}: ${cleanTitle.slice(0, 48)}`,
      category: finalCategory,
      department: finalDepartment,
      affectedLocations: Array.from(
        new Set([cleanLocation, peerComplaint?.location ?? ''].filter(Boolean))
      ),
      rootCauseStatement: analysis.rootCauseHypothesis,
      confidence: analysis.confidence,
      verificationStatus:
        analysis.analysisSource === 'gemini_ai' ? 'ai_proposed' : 'rule_based_proposed',
      supportingEvidence: [
        `Grouped automatically with ${topMatch.complaintId} (${topMatch.similarityScore}% similarity).`,
        `Incoming report ${id}: "${cleanTitle}"`,
      ],
      complaintIds: [topMatch.complaintId, id],
      recurrenceAlert: true,
      recurrenceVelocity: '2 similar complaints detected',
      recommendedPreventiveAction: analysis.recommendedPrevention,
      createdAt: now,
      updatedAt: now,
    };
    db.clusters.unshift(newCluster);
    assignedClusterId = newClusterId;
    isRepeatComplaint = true;
    if (peerComplaint && !peerComplaint.clusterId) {
      peerComplaint.clusterId = newClusterId;
    }

    addNotification(db, {
      targetRole: 'admin',
      severity: 'warning',
      title: `New Recurring Issue Cluster Formed: ${newClusterId}`,
      message: `${id} and ${topMatch.complaintId} share ${topMatch.similarityScore}% similarity under ${finalDepartment}.`,
      relatedId: newClusterId,
    });
  }

  const confidential = Boolean(isAnonymous);
  const newComplaint: Complaint = {
    id,
    title: cleanTitle,
    description: cleanDescription,
    category: finalCategory,
    aiSuggestedCategory: analysis.suggestedCategory,
    department: finalDepartment,
    location: cleanLocation,
    incidentDate: cleanDate,
    priority: finalPriority,
    status: 'Pending',
    submittedById: req.authUser!.userId,
    submittedByName: req.authUser!.name,
    submittedByEmail: req.authUser!.email,
    isAnonymous: confidential,
    trackingCode,
    language: analysis.detectedLanguage,
    translatedSummary: analysis.translatedSummary,
    sentiment: analysis.sentiment,
    frustrationScore: analysis.frustrationScore,
    sentimentSignals: analysis.sentimentSignals,
    affectedPeopleCount: analysis.affectedPeopleCount,
    requiresImmediateAttention:
      finalPriority === 'Critical' || analysis.requiresImmediateAttention,
    isOverdue: false,
    escalated: false,
    escalationLevel: 0,
    escalationHistory: [],
    reopenCount: 0,
    createdAt: now,
    updatedAt: now,
    attachment: storedAttachment,
    clusterId: assignedClusterId,
    similarityScore,
    similarComplaintIds: analysis.similarComplaints.map((m) => m.complaintId),
    duplicateMatches: analysis.similarComplaints,
    aiRootCauseHypothesis: analysis.rootCauseHypothesis,
    aiConfidence: analysis.confidence,
    confidenceFactors: analysis.confidenceFactors,
    analysisSource: analysis.analysisSource,
    isRepeatComplaint,
    history: [
      {
        id: `HIS-${Date.now().toString(36)}`,
        timestamp: now,
        actorName: confidential ? 'Confidential Reporter' : req.authUser!.name,
        actorRole: req.authUser!.role,
        action: confidential ? 'Confidential Complaint Registered' : 'Complaint Registered',
        note: `Submitted under ${finalCategory} (${finalDepartment}) affecting ${analysis.affectedPeopleCount} person(s).`,
      },
      {
        id: `HIS-${Date.now().toString(36)}-AI`,
        timestamp: now,
        actorName: 'GRIP Intelligence Engine',
        actorRole: 'system',
        action:
          analysis.analysisSource === 'gemini_ai'
            ? 'Gemini AI Triage, Sentiment & Clustering'
            : 'Rule-Based Triage, Sentiment & Clustering',
        note: assignedClusterId
          ? `Priority ${finalPriority} | Sentiment ${analysis.sentiment} (${analysis.frustrationScore}/100) | Linked to ${assignedClusterId}.`
          : `Priority ${finalPriority} | Sentiment ${analysis.sentiment} (${analysis.frustrationScore}/100).`,
      },
    ],
  };

  db.complaints.unshift(newComplaint);

  addNotification(db, {
    targetRole: 'admin',
    severity: finalPriority === 'Critical' || newComplaint.requiresImmediateAttention ? 'critical' : 'info',
    title: `New ${finalPriority} Grievance: ${id}`,
    message: `${cleanTitle} (${finalDepartment} · ${cleanLocation})`,
    relatedId: id,
  });

  addNotification(db, {
    userId: req.authUser!.userId,
    targetRole: 'user',
    severity: 'info',
    title: `Registration Confirmed: ${id}`,
    message: confidential
      ? `Your confidential complaint was logged. Reference Tracking Code: ${trackingCode}`
      : `Your complaint was routed to ${finalDepartment}.`,
    relatedId: id,
  });

  addAuditLog(db, {
    actorId: confidential ? 'CONFIDENTIAL' : req.authUser!.userId,
    actorName: confidential ? 'Confidential Reporter' : req.authUser!.name,
    actorRole: req.authUser!.role,
    action: confidential ? 'Submitted Confidential Grievance' : 'Submitted Grievance',
    targetType: 'complaint',
    targetId: id,
    details: `Registered ${finalCategory} complaint (${finalPriority} priority, sentiment ${analysis.sentiment}).`,
  });

  saveDb(db);
  res.status(201).json({ complaint: newComplaint, analysis });
});

// Authenticated Evidence Attachment Download with Path Confinement
app.get('/api/complaints/:id/attachment', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const complaint = db.complaints.find((c) => c.id === req.params.id);
  if (!complaint || !complaint.attachment?.storageId) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  if (req.authUser!.role !== 'admin' && complaint.submittedById !== req.authUser!.userId) {
    res.status(403).json({ error: 'Unauthorized to access this evidence file.' });
    return;
  }

  const filePath = path.resolve(UPLOAD_DIR, complaint.attachment.storageId);
  if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Stored file missing.' });
    return;
  }

  res.setHeader('Content-Type', complaint.attachment.type);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${complaint.attachment.name.replace(/["\r\n]/g, '_')}"`
  );
  res.sendFile(filePath);
});

// Admin Update Complaint
app.patch('/api/complaints/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const complaint = db.complaints.find((c) => c.id === req.params.id);
  if (!complaint) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  const { status, priority, department, resolutionNotes, verifiedRootCause } = req.body as {
    status?: ComplaintStatus;
    priority?: ComplaintPriority;
    department?: string;
    resolutionNotes?: string;
    verifiedRootCause?: string;
  };

  const now = new Date().toISOString();
  const changes: string[] = [];

  if (status && ['Pending', 'In Progress', 'Under Prevention', 'Resolved'].includes(status)) {
    if (complaint.status !== status) {
      changes.push(`Status: ${complaint.status} -> ${status}`);
      complaint.status = status;
      if (status === 'Resolved') {
        complaint.resolvedAt = now;
        complaint.isOverdue = false;
      }
    }
  }
  if (priority && ['Critical', 'High', 'Medium', 'Low'].includes(priority)) {
    if (complaint.priority !== priority) {
      changes.push(`Priority: ${complaint.priority} -> ${priority}`);
      complaint.priority = priority;
      complaint.requiresImmediateAttention =
        priority === 'Critical' || complaint.affectedPeopleCount >= 10;
    }
  }
  if (department && department.trim() && department.trim() !== complaint.department) {
    changes.push(`Department: ${complaint.department} -> ${department.trim()}`);
    complaint.department = department.trim();
  }
  if (typeof resolutionNotes === 'string' && resolutionNotes.trim()) {
    complaint.resolutionNotes = resolutionNotes.trim();
    changes.push('Updated resolution notes');
  }
  if (typeof verifiedRootCause === 'string' && verifiedRootCause.trim()) {
    complaint.verifiedRootCause = verifiedRootCause.trim();
    complaint.analysisSource = 'admin_verified';
    changes.push('Verified root cause');
  }

  complaint.updatedAt = now;
  if (changes.length > 0) {
    complaint.history.push({
      id: `HIS-${Date.now().toString(36)}`,
      timestamp: now,
      actorName: req.authUser!.name,
      actorRole: 'admin',
      action: 'Admin Triage Update',
      note: changes.join(' | '),
    });

    addNotification(db, {
      userId: complaint.submittedById,
      targetRole: 'user',
      severity: complaint.status === 'Resolved' ? 'resolved' : 'info',
      title: `Update on ${complaint.id}: ${complaint.status}`,
      message: complaint.resolutionNotes
        ? `${complaint.title} — ${complaint.resolutionNotes}`
        : `Your grievance has been updated by ${req.authUser!.name}.`,
      relatedId: complaint.id,
    });

    addAuditLog(db, {
      actorId: req.authUser!.userId,
      actorName: req.authUser!.name,
      actorRole: 'admin',
      action: 'Updated Grievance',
      targetType: 'complaint',
      targetId: complaint.id,
      details: changes.join(' | '),
    });
  }

  saveDb(db);
  res.json({
    complaint: sanitizeComplaintForViewer(complaint, req.authUser!.userId, req.authUser!.role),
  });
});

// Authorized Reopen Complaint (submitter on their own resolved complaint OR admin)
app.post('/api/complaints/:id/reopen', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const complaint = db.complaints.find((c) => c.id === req.params.id);
  if (!complaint) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  const isOwner = complaint.submittedById === req.authUser!.userId;
  const isAdmin = req.authUser!.role === 'admin';
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Not authorized to reopen this complaint.' });
    return;
  }
  if (complaint.status !== 'Resolved') {
    res.status(400).json({ error: 'Only resolved complaints can be reopened.' });
    return;
  }

  const { reason } = req.body as { reason?: string };
  const cleanReason = (reason ?? '').trim() || 'Issue persisted after closure.';
  const now = new Date().toISOString();

  complaint.status = 'In Progress';
  complaint.resolvedAt = undefined;
  complaint.reopenCount += 1;
  complaint.unsatisfactoryClosure = true;
  complaint.requiresImmediateAttention = true;
  complaint.updatedAt = now;

  complaint.history.push({
    id: `HIS-${Date.now().toString(36)}-REOPEN`,
    timestamp: now,
    actorName: complaint.isAnonymous && isOwner ? 'Confidential Reporter' : req.authUser!.name,
    actorRole: req.authUser!.role,
    action: `Reopened (#${complaint.reopenCount})`,
    note: cleanReason,
  });

  addNotification(db, {
    targetRole: 'admin',
    severity: 'warning',
    title: `Complaint Reopened: ${complaint.id}`,
    message: `Marked unsatisfactory and reopened: ${cleanReason}`,
    relatedId: complaint.id,
  });

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: req.authUser!.role,
    action: 'Reopened Complaint',
    targetType: 'complaint',
    targetId: complaint.id,
    details: cleanReason,
  });

  saveDb(db);
  res.json({
    complaint: sanitizeComplaintForViewer(complaint, req.authUser!.userId, req.authUser!.role),
  });
});

// Submit resolution feedback
app.post('/api/complaints/:id/feedback', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const complaint = db.complaints.find((c) => c.id === req.params.id);
  if (!complaint) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  if (complaint.submittedById !== req.authUser!.userId && req.authUser!.role !== 'admin') {
    res.status(403).json({ error: 'Only the complaint submitter can leave resolution feedback.' });
    return;
  }
  if (complaint.status !== 'Resolved') {
    res.status(400).json({ error: 'Feedback can only be submitted for resolved complaints.' });
    return;
  }

  const { rating, comment } = req.body as { rating?: number; comment?: string };
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    return;
  }

  const now = new Date().toISOString();
  complaint.feedback = {
    rating: numRating,
    comment: (comment ?? '').trim(),
    submittedAt: now,
  };
  if (numRating <= 2) {
    complaint.unsatisfactoryClosure = true;
  }
  complaint.history.push({
    id: `HIS-${Date.now().toString(36)}`,
    timestamp: now,
    actorName: complaint.isAnonymous ? 'Confidential Reporter' : req.authUser!.name,
    actorRole: req.authUser!.role,
    action: 'Resolution Feedback Submitted',
    note: `Rated ${numRating}/5${comment?.trim() ? `: "${comment.trim()}"` : ''}`,
  });

  if (numRating <= 2) {
    addNotification(db, {
      targetRole: 'admin',
      severity: 'warning',
      title: `Unsatisfactory Closure (${numRating}/5) on ${complaint.id}`,
      message: comment?.trim() || 'Submitter indicated the issue remains unresolved.',
      relatedId: complaint.id,
    });
  }

  saveDb(db);
  res.json({
    complaint: sanitizeComplaintForViewer(complaint, req.authUser!.userId, req.authUser!.role),
  });
});

// Smart Escalation Sweep & Manual Escalation
app.post('/api/escalations/run', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const result = runEscalationSweep(db, req.authUser!.name);
  res.json(result);
});

// Root Cause Clusters endpoints
app.get('/api/clusters', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const clusters = db.clusters.map((cl) => ({
    ...cl,
    complaints: db.complaints
      .filter((c) => cl.complaintIds.includes(c.id))
      .map((c) => sanitizeComplaintForViewer(c, 'ADMIN', 'admin')),
  }));
  res.json({ clusters });
});

app.post('/api/clusters/:id/verify', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const cluster = db.clusters.find((cl) => cl.id === req.params.id);
  if (!cluster) {
    res.status(404).json({ error: 'Root cause cluster not found.' });
    return;
  }

  const { rootCauseStatement, recommendedPreventiveAction } = req.body as {
    rootCauseStatement?: string;
    recommendedPreventiveAction?: string;
  };

  const now = new Date().toISOString();
  if (rootCauseStatement?.trim()) cluster.rootCauseStatement = rootCauseStatement.trim();
  if (recommendedPreventiveAction?.trim()) {
    cluster.recommendedPreventiveAction = recommendedPreventiveAction.trim();
  }
  cluster.verificationStatus = 'admin_verified';
  cluster.verifiedBy = req.authUser!.name;
  cluster.verifiedAt = now;
  cluster.updatedAt = now;

  for (const cid of cluster.complaintIds) {
    const c = db.complaints.find((item) => item.id === cid);
    if (c) {
      c.verifiedRootCause = cluster.rootCauseStatement;
      c.analysisSource = 'admin_verified';
    }
  }

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: 'Verified Root Cause Finding',
    targetType: 'cluster',
    targetId: cluster.id,
    details: `Marked ${cluster.id} as Admin Verified: ${cluster.rootCauseStatement.slice(0, 120)}`,
  });

  saveDb(db);
  res.json({ cluster });
});

app.post('/api/clusters/rescan', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  let newlyLinked = 0;
  const now = new Date().toISOString();

  for (const c of db.complaints) {
    if (c.clusterId) continue;
    const matches = findSimilarComplaints(
      c.title,
      c.description,
      c.location,
      db.complaints,
      c.id,
      c.incidentDate,
      c.category
    );
    const clusteredMatch = matches.find((m) => m.clusterId && m.similarityScore >= 36);
    if (clusteredMatch?.clusterId) {
      const cluster = db.clusters.find((cl) => cl.id === clusteredMatch.clusterId);
      if (cluster) {
        c.clusterId = cluster.id;
        c.isRepeatComplaint = true;
        c.similarityScore = clusteredMatch.similarityScore;
        if (!cluster.complaintIds.includes(c.id)) cluster.complaintIds.push(c.id);
        cluster.updatedAt = now;
        newlyLinked += 1;
      }
    }
  }

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: 'Executed Similarity Cluster Scan',
    targetType: 'cluster',
    targetId: 'ALL',
    details: `Scanned unclustered complaints; linked ${newlyLinked} additional grievances.`,
  });

  saveDb(db);
  res.json({ newlyLinked, totalClusters: db.clusters.length });
});

// Preventive Actions endpoints
app.get('/api/prevention', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  res.json({ preventiveActions: db.preventiveActions });
});

app.post('/api/prevention', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { clusterId, title, description, department, ownerName, priority, targetDate } = req.body as {
    clusterId?: string;
    title?: string;
    description?: string;
    department?: string;
    ownerName?: string;
    priority?: ComplaintPriority;
    targetDate?: string;
  };

  if (!clusterId || !title?.trim() || !description?.trim()) {
    res.status(400).json({ error: 'Cluster, action title, and description are required.' });
    return;
  }

  const db = getDb();
  const cluster = db.clusters.find((cl) => cl.id === clusterId);
  if (!cluster) {
    res.status(404).json({ error: 'Target root cause cluster not found.' });
    return;
  }

  const now = new Date().toISOString();
  const actionId = createNextPreventionId(db);
  const newAction = {
    id: actionId,
    clusterId: cluster.id,
    clusterTitle: cluster.title,
    title: title.trim(),
    description: description.trim(),
    department: (department ?? cluster.department).trim(),
    ownerName: (ownerName ?? req.authUser!.name).trim(),
    status: 'Scheduled' as PreventionStatus,
    priority: priority ?? 'High',
    targetDate: targetDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    verificationWindowDays: 30,
    preActionComplaints: cluster.complaintIds.length,
    postActionComplaints: 0,
    effectivenessRate: 0,
    recurrenceDetectedAfterAction: false,
    createdAt: now,
    updatedAt: now,
  };

  db.preventiveActions.unshift(newAction);

  for (const cid of cluster.complaintIds) {
    const c = db.complaints.find((item) => item.id === cid);
    if (c && c.status !== 'Resolved') {
      c.status = 'Under Prevention';
      c.updatedAt = now;
    }
  }

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: 'Created Preventive Action',
    targetType: 'prevention',
    targetId: actionId,
    details: `Scheduled "${newAction.title}" for ${newAction.department}.`,
  });

  saveDb(db);
  res.status(201).json({ preventiveAction: newAction });
});

app.patch('/api/prevention/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const action = db.preventiveActions.find((pa) => pa.id === req.params.id);
  if (!action) {
    res.status(404).json({ error: 'Preventive action not found.' });
    return;
  }

  const { status, ownerName, targetDate, verificationNote } = req.body as {
    status?: PreventionStatus;
    ownerName?: string;
    targetDate?: string;
    verificationNote?: string;
  };

  const now = new Date().toISOString();
  const validStatuses: PreventionStatus[] = [
    'Proposed',
    'Scheduled',
    'In Progress',
    'Implemented',
    'Monitoring',
    'Verified Effective',
    'Ineffective - Recurred',
  ];

  if (status && validStatuses.includes(status)) {
    action.status = status;
    if (status === 'Implemented' || status === 'Monitoring') {
      action.implementedAt = action.implementedAt ?? now;
      action.recurrenceDetectedAfterAction = false;
      action.effectivenessRate = Math.max(action.effectivenessRate, 85);
      const cluster = db.clusters.find((cl) => cl.id === action.clusterId);
      if (cluster) {
        cluster.recurrenceAlert = false;
        cluster.recurrenceVelocity = 'Monitoring post-implementation';
        cluster.updatedAt = now;
      }
    } else if (status === 'Verified Effective') {
      action.implementedAt = action.implementedAt ?? now;
      action.verifiedEffectiveAt = now;
      action.recurrenceDetectedAfterAction = false;
      action.effectivenessRate =
        action.postActionComplaints === 0
          ? 100
          : Math.max(
              50,
              Math.round(
                ((action.preActionComplaints - action.postActionComplaints) /
                  Math.max(1, action.preActionComplaints)) *
                  100
              )
            );
      const cluster = db.clusters.find((cl) => cl.id === action.clusterId);
      if (cluster) {
        cluster.recurrenceAlert = false;
        cluster.recurrenceVelocity = 'Verified stabilized (0 post-fix recurrences)';
        cluster.updatedAt = now;
      }
    } else if (status === 'Ineffective - Recurred') {
      action.recurrenceDetectedAfterAction = true;
      action.verifiedEffectiveAt = undefined;
    }
  }
  if (ownerName?.trim()) action.ownerName = ownerName.trim();
  if (targetDate?.trim()) action.targetDate = targetDate.trim();
  if (verificationNote?.trim()) action.verificationNote = verificationNote.trim();
  action.updatedAt = now;

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: 'Updated Preventive Action',
    targetType: 'prevention',
    targetId: action.id,
    details: `Status set to ${action.status}.`,
  });

  saveDb(db);
  res.json({ preventiveAction: action });
});

// Fix Tracker Verification Endpoint (Admin confirms fix held OR records recurrence)
app.post('/api/prevention/:id/verify', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const action = db.preventiveActions.find((pa) => pa.id === req.params.id);
  if (!action) {
    res.status(404).json({ error: 'Preventive action not found.' });
    return;
  }

  const { outcome, verificationNote, verificationWindowDays } = req.body as {
    outcome?: 'verified_effective' | 'recurred';
    verificationNote?: string;
    verificationWindowDays?: number;
  };

  if (outcome !== 'verified_effective' && outcome !== 'recurred') {
    res.status(400).json({ error: 'Verification outcome must be "verified_effective" or "recurred".' });
    return;
  }

  const now = new Date().toISOString();
  if (typeof verificationWindowDays === 'number' && verificationWindowDays >= 7) {
    action.verificationWindowDays = Math.round(verificationWindowDays);
  }

  const cluster = db.clusters.find((cl) => cl.id === action.clusterId);

  if (outcome === 'verified_effective') {
    action.implementedAt = action.implementedAt ?? now;
    action.verifiedEffectiveAt = now;
    action.status = 'Verified Effective';
    action.recurrenceDetectedAfterAction = false;
    action.effectivenessRate =
      action.postActionComplaints === 0
        ? 100
        : Math.max(
            50,
            Math.round(
              ((action.preActionComplaints - action.postActionComplaints) /
                Math.max(1, action.preActionComplaints)) *
                100
            )
          );
    action.verificationNote =
      verificationNote?.trim() ||
      `Verified by ${req.authUser!.name}: zero repeat complaints returned across ${
        action.verificationWindowDays ?? 30
      }-day monitoring window.`;

    if (cluster) {
      cluster.recurrenceAlert = false;
      cluster.recurrenceVelocity = 'Verified stabilized (0 post-fix recurrences)';
      cluster.updatedAt = now;
    }

    addNotification(db, {
      targetRole: 'admin',
      severity: 'resolved',
      title: `Preventive Fix Verified Effective: ${action.id}`,
      message: `${action.title} confirmed 0 post-fix recurrences (${action.effectivenessRate}% PES contribution).`,
      relatedId: action.clusterId,
    });
  } else {
    action.status = 'Ineffective - Recurred';
    action.verifiedEffectiveAt = undefined;
    action.recurrenceDetectedAfterAction = true;
    action.postActionComplaints += 1;
    action.effectivenessRate = Math.max(
      10,
      Math.round(
        ((action.preActionComplaints - action.postActionComplaints) /
          Math.max(1, action.preActionComplaints)) *
          100
      )
    );
    action.verificationNote =
      verificationNote?.trim() ||
      `Fix Tracker recorded recurrence after deployment. Root cause re-evaluation required.`;

    if (cluster) {
      cluster.recurrenceAlert = true;
      cluster.recurrenceVelocity = 'Recurred post-intervention';
      cluster.updatedAt = now;
    }

    addNotification(db, {
      targetRole: 'admin',
      severity: 'critical',
      title: `Fix Verification Failed: ${action.id}`,
      message: `${action.clusterId} recurred during monitoring window. Re-open root cause investigation.`,
      relatedId: action.clusterId,
    });
  }

  action.updatedAt = now;
  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: outcome === 'verified_effective' ? 'Verified Fix Effective' : 'Flagged Fix Recurrence',
    targetType: 'prevention',
    targetId: action.id,
    details: action.verificationNote,
  });

  saveDb(db);
  res.json({ preventiveAction: action });
});

// Admin Demo Sandbox Reset (restores clean SQLite baseline for repeatable live verification)
app.post('/api/demo/reset', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = resetSeedDatabase(req.authUser!.name);
  res.json({
    ok: true,
    message: 'SQLite database restored to clean baseline.',
    totalComplaints: db.complaints.length,
    totalClusters: db.clusters.length,
  });
});

// Admin Analytics endpoint (supports heatmap Department & Category filtering)
app.get('/api/analytics', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const dept = typeof req.query.department === 'string' ? req.query.department : 'All';
  const cat = typeof req.query.category === 'string' ? req.query.category : 'All';
  const analytics = computeAnalytics(db, dept, cat);
  res.json(analytics);
});

// GRIP Intelligence Assistant endpoint
app.post('/api/assistant/query', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { question } = req.body as { question?: string };
  const cleanQuestion = (question ?? '').trim();
  if (!cleanQuestion || cleanQuestion.length > 1000) {
    res.status(400).json({ error: 'Question must be between 1 and 1000 characters.' });
    return;
  }

  const db = getDb();
  const analytics = computeAnalytics(db);
  const result = await answerIntelligenceQuestion(
    cleanQuestion,
    analytics,
    db.complaints,
    db.clusters,
    db.preventiveActions
  );

  addAuditLog(db, {
    actorId: req.authUser!.userId,
    actorName: req.authUser!.name,
    actorRole: 'admin',
    action: 'Queried GRIP Intelligence Assistant',
    targetType: 'assistant',
    targetId: result.source,
    details: cleanQuestion.slice(0, 140),
  });
  saveDb(db);

  res.json(result);
});

// Notifications endpoints
app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const isAdmin = req.authUser?.role === 'admin';
  const list = db.notifications.filter((n) => {
    if (isAdmin) return n.targetRole === 'admin' || n.targetRole === 'all';
    return n.targetRole === 'all' || n.userId === req.authUser?.userId;
  });
  res.json({ notifications: list.slice(0, 30) });
});

app.post('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const item = db.notifications.find((n) => n.id === req.params.id);
  if (item) {
    if (req.authUser?.role !== 'admin' && item.userId && item.userId !== req.authUser?.userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    item.read = true;
    saveDb(db);
  }
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  const isAdmin = req.authUser?.role === 'admin';
  for (const n of db.notifications) {
    if (isAdmin && (n.targetRole === 'admin' || n.targetRole === 'all')) n.read = true;
    else if (!isAdmin && (n.targetRole === 'all' || n.userId === req.authUser?.userId)) n.read = true;
  }
  saveDb(db);
  res.json({ ok: true });
});

// Audit Logs (Admin only)
app.get('/api/audit-logs', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = getDb();
  res.json({ auditLogs: db.auditLogs.slice(0, 120) });
});

  // Malformed JSON and API Error Handler (no stack traces leaked)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Malformed JSON request payload.' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error processing request.' });
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApp();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) res.sendFile(indexFile);
      else res.status(404).send('Build output not found.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GRIP AI server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('Failed to start GRIP AI server:', err);
    process.exit(1);
  });
}

