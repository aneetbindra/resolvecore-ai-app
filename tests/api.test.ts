import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server.ts';

let server: http.Server;
let baseUrl = '';

async function requestJson(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    rawBody?: string;
  } = {}
): Promise<{ status: number; headers: Headers; data: Record<string, any> }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.rawBody !== undefined
        ? options.rawBody
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });
  const text = await res.text();
  let data: Record<string, any> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, any>) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, headers: res.headers, data };
}

describe('GRIP AI REST API & Closed-Loop Integration', () => {
  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('serves health and public non-PII summary with HTTP security headers', async () => {
    const health = await requestJson('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(health.headers.get('x-powered-by'), null);

    const summary = await requestJson('/api/public/summary');
    assert.equal(summary.status, 200);
    assert.ok(summary.data.totalComplaints >= 18);
    assert.ok(typeof summary.data.overallPreventionEffectiveness === 'number');
  });

  it('enforces RBAC, rejects unauthenticated requests, and validates malformed inputs', async () => {
    const unauth = await requestJson('/api/complaints');
    assert.equal(unauth.status, 401);

    const badJson = await requestJson('/api/auth/login', {
      method: 'POST',
      rawBody: '{bad-json',
    });
    assert.equal(badJson.status, 400);

    const userLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena.vance@org.edu', password: 'UserDemo#2026' },
    });
    assert.equal(userLogin.status, 200);
    assert.equal(userLogin.data.user.role, 'user');

    const forbiddenAdminRoute = await requestJson('/api/analytics', {
      token: userLogin.data.token,
    });
    assert.equal(forbiddenAdminRoute.status, 403);

    const deniedAdminReg = await requestJson('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Unauthorized Admin',
        email: `unauth-${Date.now()}@org.edu`,
        password: 'Password#1234',
        role: 'admin',
        adminAccessCode: 'WRONG-CODE',
      },
    });
    assert.equal(deniedAdminReg.status, 403);

    const badParam = await requestJson('/api/complaints/invalid$id/reopen', {
      method: 'POST',
      token: userLogin.data.token,
      body: { reason: 'test' },
    });
    assert.equal(badParam.status, 400);
  });

  it('supports confidential grievance lookup without exposing reporter PII', async () => {
    const okTrack = await requestJson('/api/complaints/track', {
      method: 'POST',
      body: { complaintId: 'GRV-2026-0116', trackingCode: 'TRK-849210' },
    });
    assert.equal(okTrack.status, 200);
    assert.equal(okTrack.data.id, 'GRV-2026-0116');
    assert.equal(okTrack.data.submittedByEmail, undefined);

    const wrongTrack = await requestJson('/api/complaints/track', {
      method: 'POST',
      body: { complaintId: 'GRV-2026-0116', trackingCode: 'TRK-000000' },
    });
    assert.equal(wrongTrack.status, 404);
  });

  it('executes full closed-loop lifecycle and restores clean SQLite baseline', async () => {
    const adminLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@resolvecore.org', password: 'AdminDemo#2026' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token as string;

    // 1. Paraphrased repeat submission auto-links to CLU-001
    const submitRes = await requestJson('/api/complaints', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'North Wing Floor 2 feels like a stifling oven every afternoon',
        description:
          'Twelve engineers are sweating in unbearable heat because vents emit warm air after 14:00.',
        category: 'Auto-Detect',
        department: 'Auto-Assign',
        location: 'North Wing Floor 2',
        incidentDate: new Date().toISOString().slice(0, 10),
        priority: 'Auto-Prioritize',
        isAnonymous: true,
        affectedPeopleCount: 12,
      },
    });
    assert.equal(submitRes.status, 201);
    assert.equal(submitRes.data.complaint.isRepeatComplaint, true);
    assert.equal(submitRes.data.complaint.clusterId, 'CLU-001');

    // 2. Verify cluster root cause
    const verifyCluster = await requestJson('/api/clusters/CLU-003/verify', {
      method: 'POST',
      token: adminToken,
      body: {
        rootCauseStatement: 'Verified: Route 4 shift-change overcrowding at West Gate Hub.',
      },
    });
    assert.equal(verifyCluster.status, 200);
    assert.equal(verifyCluster.data.cluster.verificationStatus, 'admin_verified');

    // 3. Deploy PA-003 and verify effectiveness
    const patchAction = await requestJson('/api/prevention/PA-003', {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Implemented' },
    });
    assert.equal(patchAction.status, 200);

    const verifyFix = await requestJson('/api/prevention/PA-003/verify', {
      method: 'POST',
      token: adminToken,
      body: { outcome: 'verified_effective', verificationWindowDays: 21 },
    });
    assert.equal(verifyFix.status, 200);
    assert.equal(verifyFix.data.preventiveAction.status, 'Verified Effective');

    // 4. Recurrence simulation flips Verified Effective action to Ineffective - Recurred
    const recurComplaint = await requestJson('/api/complaints', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Route 4 express coach skipped West Gate Hub again',
        description:
          'Fifteen commuters stood stranded at West Gate Hub because the evening shuttle bypassed the stop.',
        category: 'Transport',
        department: 'Campus & Fleet Transit',
        location: 'West Gate Hub',
        incidentDate: new Date().toISOString().slice(0, 10),
        priority: 'High',
        affectedPeopleCount: 15,
      },
    });
    assert.equal(recurComplaint.status, 201);

    const preventionAfter = await requestJson('/api/prevention', { token: adminToken });
    const pa003 = (preventionAfter.data.preventiveActions as Array<Record<string, any>>).find(
      (p) => p.id === 'PA-003'
    );
    assert.equal(pa003?.status, 'Ineffective - Recurred');

    // 5. Restore SQLite baseline
    const resetRes = await requestJson('/api/demo/reset', {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.ok, true);
  });
});
