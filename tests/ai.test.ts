import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeComplaintWithIntelligence,
  analyzeSentimentAndImpact,
  answerIntelligenceQuestion,
  computeTextSimilarity,
  extractSemanticConcepts,
  findSimilarComplaints,
} from '../server/ai.ts';
import { computeAnalytics, getDb } from '../server/db.ts';

describe('GRIP AI Semantic NLP & Intelligence Engine', () => {
  it('extracts domain semantic concepts from paraphrased descriptions', () => {
    const concepts = extractSemanticConcepts(
      'Room feels like an oven with stifling heat and zero airflow'
    );
    assert.ok(concepts.some((c) => c.id === 'thermal_hvac'));

    const transit = extractSemanticConcepts(
      'Evening shuttle bypassed the overcrowded curb stop'
    );
    assert.ok(transit.some((c) => c.id === 'transit_shuttle'));
  });

  it('matches paraphrased HVAC complaints with high semantic similarity', () => {
    const db = getDb();
    const matches = findSimilarComplaints(
      'Conference bay feels like an oven every afternoon',
      'Stifling heat and warm airflow on North Wing Floor 2 makes working impossible for 14 staff.',
      'North Wing',
      db.complaints,
      undefined,
      new Date().toISOString().slice(0, 10),
      'Infrastructure'
    );

    assert.ok(matches.length > 0, 'Expected at least one semantic match');
    assert.ok(
      matches[0].similarityScore >= 40,
      `Expected >= 40% match score, got ${matches[0].similarityScore}%`
    );
    assert.ok(
      matches[0].matchedFactors.some((f) => f.includes('Semantic Concept')),
      'Expected semantic concept explanation in matchedFactors'
    );
  });

  it('computes bounded similarity scores and handles empty inputs', () => {
    assert.equal(computeTextSimilarity('', 'hvac cooling failure'), 0);
    const selfScore = computeTextSimilarity(
      'HVAC cooling failure on North Wing',
      'HVAC cooling failure on North Wing'
    );
    assert.ok(selfScore > 0.85 && selfScore <= 0.98);
  });

  it('detects negative frustration and multi-person operational impact', () => {
    const neg = analyzeSentimentAndImpact(
      'Portal authentication outage affecting entire floor!',
      '18 staff were kicked out repeatedly with unsaved work lost. Totally unacceptable!',
      18
    );
    assert.equal(neg.sentiment, 'Negative');
    assert.ok(neg.frustrationScore >= 55);
    assert.equal(neg.multiPersonDetected, true);
    assert.equal(neg.affectedPeopleCount, 18);

    const pos = analyzeSentimentAndImpact(
      'Lighting repair resolved smoothly',
      'Thank you for the prompt and helpful fix in the hallway.'
    );
    assert.equal(pos.sentiment, 'Positive');
    assert.ok(pos.frustrationScore < 40);
  });

  it('supports Hindi Devanagari complaints and emits explainable confidence factors', async () => {
    const db = getDb();
    const analysis = await analyzeComplaintWithIntelligence(
      {
        title: 'उत्तरी विंग में एसी और कूलिंग बार-बार खराब है',
        description: 'सभी कर्मचारी भारी गर्मी से परेशान हैं और तापमान बहुत अधिक है।',
        location: 'North Wing Floor 2',
        language: 'hi',
        affectedPeopleCount: 12,
      },
      db.complaints,
      db.clusters
    );

    assert.equal(analysis.detectedLanguage, 'hi');
    assert.ok(analysis.translatedSummary && analysis.translatedSummary.length > 10);
    assert.equal(analysis.suggestedCategory, 'Infrastructure');
    assert.ok(analysis.confidenceFactors.length >= 2);
    assert.equal(analysis.requiresImmediateAttention, true);
  });

  it('synthesizes live diagnostic answers for assistant queries', async () => {
    const db = getDb();
    const analytics = computeAnalytics(db);

    const rootCauseAns = await answerIntelligenceQuestion(
      'What are the most common root causes?',
      analytics,
      db.complaints,
      db.clusters,
      db.preventiveActions
    );
    assert.ok(rootCauseAns.referencedClusterIds.length > 0);
    assert.ok(rootCauseAns.answer.includes('CLU-'));

    const pesAns = await answerIntelligenceQuestion(
      'Have previous preventive actions worked?',
      analytics,
      db.complaints,
      db.clusters,
      db.preventiveActions
    );
    assert.ok(pesAns.answer.includes('Prevention Effectiveness Score'));
  });
});
