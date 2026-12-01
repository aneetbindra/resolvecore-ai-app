import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createSessionToken,
  hashPassword,
  timingSafeEqualStrings,
  verifyPassword,
  verifySessionToken,
} from '../server/auth.ts';
import {
  computeAnalytics,
  computeCrossRelationships,
  getDb,
  sanitizeComplaintForViewer,
} from '../server/db.ts';

describe('Authentication, Security & Relational SQLite Analytics', () => {
  it('hashes passwords with unique scrypt salts and verifies securely', () => {
    const hashA = hashPassword('StrongPass#2026');
    const hashB = hashPassword('StrongPass#2026');

    assert.notEqual(hashA, hashB, 'Salts must produce distinct password hashes');
    assert.equal(verifyPassword('StrongPass#2026', hashA), true);
    assert.equal(verifyPassword('WrongPassword', hashA), false);
    assert.equal(verifyPassword('StrongPass#2026', 'malformed-hash'), false);
  });

  it('performs constant-time string comparisons cleanly', () => {
    assert.equal(timingSafeEqualStrings('SecretCode-123', 'SecretCode-123'), true);
    assert.equal(timingSafeEqualStrings('SecretCode-123', 'SecretCode-124'), false);
    assert.equal(timingSafeEqualStrings('short', 'much-longer-string'), false);
  });

  it('signs and validates session tokens while rejecting tampered signatures', () => {
    const token = createSessionToken({
      userId: 'USR-TEST-1',
      email: 'tester@resolvecore.org',
      name: 'Test User',
      role: 'admin',
    });

    const verified = verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified?.userId, 'USR-TEST-1');
    assert.equal(verified?.role, 'admin');

    const [payloadPart, sigPart] = token.split('.');
    const tamperedSig = `${sigPart.slice(0, -1)}${sigPart.endsWith('A') ? 'B' : 'A'}`;
    assert.equal(verifySessionToken(`${payloadPart}.${tamperedSig}`), null);
    assert.equal(verifySessionToken('invalid.token.shape'), null);
  });

  it('masks confidential complainant identity from admins and peers but preserves for owner', () => {
    const db = getDb();
    const anonComplaint = db.complaints.find((c) => c.isAnonymous);
    assert.ok(anonComplaint, 'Expected at least one seeded anonymous complaint');

    const forAdmin = sanitizeComplaintForViewer(anonComplaint!, 'USR-ADMIN', 'admin');
    assert.equal(forAdmin.submittedById, 'CONFIDENTIAL');
    assert.equal(forAdmin.submittedByName, 'Confidential Reporter');
    assert.equal(forAdmin.submittedByEmail, 'protected@confidential');
    assert.equal(forAdmin.trackingCode, undefined);

    const forOwner = sanitizeComplaintForViewer(
      anonComplaint!,
      anonComplaint!.submittedById,
      'user'
    );
    assert.equal(forOwner.submittedById, anonComplaint!.submittedById);
    assert.equal(forOwner.trackingCode, anonComplaint!.trackingCode);
  });

  it('computes SQLite analytics, PES, cross-relationships, and predictive estimates', () => {
    const db = getDb();
    assert.ok(db.complaints.length >= 18);
    assert.ok(db.clusters.length >= 4);
    assert.ok(db.preventiveActions.length >= 4);

    const analytics = computeAnalytics(db);
    assert.ok(analytics.kpis.totalComplaints >= 18);
    assert.ok(analytics.pesMetrics.score >= 0 && analytics.pesMetrics.score <= 100);
    assert.ok(analytics.departmentScorecard.length >= 4);
    assert.ok(analytics.predictiveAnalytics.every((p) => p.isEstimate === true));

    const links = computeCrossRelationships(db.complaints, db.clusters, db.preventiveActions);
    assert.ok(links.length > 0, 'Expected cross-department/zone links');
  });
});
