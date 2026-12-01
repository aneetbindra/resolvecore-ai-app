import { GoogleGenAI, Type } from '@google/genai';
import type {
  AnalyticsSummary,
  AssistantResponse,
  Complaint,
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintPriority,
  PreSubmitAnalysis,
  PreventiveAction,
  RootCauseCluster,
  SentimentTone,
  SimilarComplaintMatch,
} from '../src/types.ts';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) {
    return null;
  }
  const key = process.env.GEMINI_API_KEY!.trim();
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'this', 'that', 'these', 'those', 'it', 'its', 'they', 'their', 'from', 'as',
  'not', 'no', 'can', 'could', 'would', 'should', 'will', 'there', 'here', 'when',
  'where', 'which', 'who', 'what', 'how', 'very', 'more', 'also', 'our', 'we', 'my',
  'issue', 'problem', 'complaint', 'report', 'reported', 'again', 'still', 'feels',
  'like', 'around', 'every', 'after', 'during',
]);

const HINDI_GLOSSARY: Array<[RegExp, string]> = [
  [/एसी|कूलिंग|गर्मी|तापमान|वेंटिलेशन/g, 'hvac cooling temperature ventilation'],
  [/पानी|रिसाव|पाइप|नली/g, 'water leak plumbing'],
  [/बिजली|लाइट|पावर|अंधेरा/g, 'power electrical lighting'],
  [/लिफ्ट|एलिवेटर/g, 'elevator lift'],
  [/बस|शटल|परिवहन|रूट|देरी|भीड़/g, 'shuttle bus transport route delay crowded'],
  [/लॉगिन|पोर्टल|पासवर्ड|नेटवर्क|वाईफाई|इंटरनेट|सर्वर/g, 'login portal network wifi server timeout'],
  [/बैज|कार्ड|दरवाजा|सुरक्षा|कैमरा|ताला/g, 'badge card door security camera lock'],
  [/मंजूरी|दस्तावेज|फॉर्म|प्रशासन|देरी/g, 'approval document form administration delay'],
  [/बार-बार|लगातार|हमेशा|रोज़/g, 'repeated recurring daily chronic'],
  [/खराब|बंद|टूटा|असफल/g, 'broken down failing'],
  [/सभी|पूरे|कई लोग|छात्र|कर्मचारी/g, 'everyone entire floor multiple people staff'],
];

// Domain Semantic Concept Graph for paraphrase-resilient similarity detection
const SEMANTIC_CONCEPTS: Array<{ id: string; label: string; cues: string[] }> = [
  {
    id: 'thermal_hvac',
    label: 'Thermal / HVAC Airflow',
    cues: [
      'hvac', 'cooling', 'chiller', 'temperature', 'ventilation', 'thermostat', 'damper',
      'vav', 'warm', 'hot', 'heat', 'overheat', 'overheating', 'oven', 'sauna', 'stuffy',
      'sweating', 'humid', 'humidity', 'airflow', 'vents', 'breeze', 'stifling', '28c', '29c',
      'air', 'conditioning',
    ],
  },
  {
    id: 'water_plumbing',
    label: 'Water / Plumbing Leak',
    cues: ['water', 'leak', 'leaking', 'pipe', 'plumbing', 'flood', 'drip', 'seepage', 'restroom', 'drain'],
  },
  {
    id: 'electrical_poe',
    label: 'Electrical / PoE Power',
    cues: ['power', 'electrical', 'voltage', 'sag', 'brownout', 'outage', 'blackout', 'poe', 'circuit', 'ups', 'flicker'],
  },
  {
    id: 'auth_sso',
    label: 'SSO / Portal Session Timeout',
    cues: [
      'sso', 'login', 'portal', 'session', 'timeout', 'timed', 'token', '401', 'authentication',
      'logout', 'logs', 'expired', 'expiration', 'disconnect', 'disconnects', 'kicked', 'unsaved',
      'vpn', 'refresh', 'proxy',
    ],
  },
  {
    id: 'transit_shuttle',
    label: 'Shuttle Capacity & Route Skip',
    cues: [
      'shuttle', 'bus', 'route', 'coach', 'commute', 'commuters', 'stranded', 'bypass', 'bypassed',
      'skip', 'skipped', 'overcrowded', 'packed', 'full', 'curb', 'stop', 'pickup', 'delay', 'waiting',
    ],
  },
  {
    id: 'security_badge',
    label: 'Badge Reader & Door Access',
    cues: [
      'badge', 'badges', 'card', 'keycard', 'reader', 'scanner', 'door', 'entry', 'locked',
      'reject', 'rejects', 'rejected', 'blinks', 'red', 'access', 'security', 'escort', 'offline',
    ],
  },
  {
    id: 'admin_workflow',
    label: 'Approval & Records Bottleneck',
    cues: ['approval', 'onboarding', 'paperwork', 'desk', 'records', 'compliance', 'invoice', 'reimbursement', 'stuck', 'tracking'],
  },
];

function normalizeForNlp(text: string): { normalized: string; hasDevanagari: boolean } {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  let normalized = text.toLowerCase();
  if (hasDevanagari) {
    for (const [pattern, replacement] of HINDI_GLOSSARY) {
      normalized = normalized.replace(pattern, ` ${replacement} `);
    }
  }
  return { normalized, hasDevanagari };
}

function tokenize(text: string): string[] {
  const { normalized } = normalizeForNlp(text);
  return normalized
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

export function extractSemanticConcepts(text: string): Array<{ id: string; label: string }> {
  const tokens = new Set(tokenize(text));
  const { normalized } = normalizeForNlp(text);
  const found: Array<{ id: string; label: string }> = [];
  for (const concept of SEMANTIC_CONCEPTS) {
    const hasMatch = concept.cues.some((cue) =>
      cue.includes(' ') ? normalized.includes(cue) : tokens.has(cue)
    );
    if (hasMatch) {
      found.push({ id: concept.id, label: concept.label });
    }
  }
  return found;
}

export function computeTextSimilarity(a: string, b: string): number {
  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [term, countA] of freqA) {
    normA += countA * countA;
    const countB = freqB.get(term) ?? 0;
    dot += countA * countB;
  }
  for (const [, countB] of freqB) {
    normB += countB * countB;
  }
  const cosine = normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let shared = 0;
  for (const t of setA) {
    if (setB.has(t)) shared += 1;
  }
  const jaccard = shared / new Set([...tokensA, ...tokensB]).size;

  // Semantic Concept overlap boost for paraphrased duplicates
  const conceptsA = new Set(extractSemanticConcepts(a).map((c) => c.id));
  const conceptsB = new Set(extractSemanticConcepts(b).map((c) => c.id));
  let conceptUnion = new Set([...conceptsA, ...conceptsB]).size;
  let conceptInter = 0;
  for (const cid of conceptsA) {
    if (conceptsB.has(cid)) conceptInter += 1;
  }
  const conceptScore = conceptUnion > 0 ? conceptInter / conceptUnion : 0;

  const blended =
    conceptInter > 0
      ? cosine * 0.36 + jaccard * 0.18 + conceptScore * 0.46
      : cosine * 0.65 + jaccard * 0.35;

  return Math.min(0.98, Math.round(blended * 100) / 100);
}

export function findSimilarComplaints(
  title: string,
  description: string,
  location: string,
  existingComplaints: Complaint[],
  excludeId?: string,
  incidentDate?: string,
  requestedCategory?: string
): SimilarComplaintMatch[] {
  const queryText = `${title} ${description} ${location}`;
  const queryConcepts = extractSemanticConcepts(queryText);
  const queryConceptIds = new Set(queryConcepts.map((c) => c.id));
  const queryDateMs = incidentDate ? new Date(incidentDate).getTime() : Date.now();
  const matches: SimilarComplaintMatch[] = [];

  for (const c of existingComplaints) {
    if (excludeId && c.id === excludeId) continue;
    const candidateText = `${c.title} ${c.description} ${c.location}`;
    let score = computeTextSimilarity(queryText, candidateText);
    const matchedFactors: string[] = [];

    const candidateConcepts = extractSemanticConcepts(candidateText);
    const sharedConcepts = candidateConcepts.filter((cc) => queryConceptIds.has(cc.id));
    if (sharedConcepts.length > 0) {
      matchedFactors.push(`Semantic Concept (${sharedConcepts[0].label})`);
    }
    if (score >= 0.22) matchedFactors.push('Keywords');

    if (
      location &&
      c.location &&
      (c.location.toLowerCase().includes(location.toLowerCase()) ||
        location.toLowerCase().includes(c.location.toLowerCase()) ||
        location
          .toLowerCase()
          .split(/\s+/)
          .some((part) => part.length > 3 && c.location.toLowerCase().includes(part)))
    ) {
      score = Math.min(0.98, score + 0.1);
      matchedFactors.push('Location Zone');
    }

    if (requestedCategory && requestedCategory !== 'Auto-Detect' && c.category === requestedCategory) {
      score = Math.min(0.98, score + 0.04);
      matchedFactors.push('Category');
    }

    if (c.incidentDate && !Number.isNaN(queryDateMs)) {
      const diffDays = Math.abs(queryDateMs - new Date(c.incidentDate).getTime()) / 86400000;
      if (diffDays <= 14) {
        score = Math.min(0.98, score + 0.05);
        matchedFactors.push('Date Proximity (≤14d)');
      }
    }

    if (score >= 0.28) {
      matches.push({
        complaintId: c.id,
        title: c.title,
        similarityScore: Math.round(score * 100),
        status: c.status,
        clusterId: c.clusterId,
        matchedFactors: matchedFactors.length > 0 ? matchedFactors : ['Keywords'],
      });
    }
  }

  return matches.sort((x, y) => y.similarityScore - x.similarityScore).slice(0, 5);
}

export function analyzeSentimentAndImpact(
  title: string,
  description: string,
  explicitAffectedPeople?: number
): {
  sentiment: SentimentTone;
  frustrationScore: number;
  sentimentSignals: string[];
  affectedPeopleCount: number;
  multiPersonDetected: boolean;
} {
  const { normalized } = normalizeForNlp(`${title} ${description}`);

  const negativeTerms = [
    'frustrat', 'unacceptable', 'stranded', 'failed', 'failing', 'broken', 'again',
    'repeatedly', 'terrible', 'unsafe', 'ignored', 'outage', 'overcrowded', 'blocked',
    'stuck', 'delay', 'waiting', 'rejected', 'impossible', 'worst', 'angry', 'chronic',
    'hazard', 'disrupt', 'oven', 'stifling', 'unusable', 'kicked', 'bypassed',
  ];
  const positiveTerms = [
    'resolved', 'appreciate', 'thank', 'helpful', 'improved', 'prompt', 'fixed', 'smooth',
  ];

  const signals: string[] = [];
  let negHits = 0;
  let posHits = 0;

  for (const term of negativeTerms) {
    if (normalized.includes(term)) {
      negHits += 1;
      if (signals.length < 4) signals.push(term);
    }
  }
  for (const term of positiveTerms) {
    if (normalized.includes(term)) posHits += 1;
  }

  const exclamationBoost = (description.match(/!/g) || []).length * 6;
  let frustrationScore = Math.min(96, 28 + negHits * 14 + exclamationBoost - posHits * 15);
  frustrationScore = Math.max(8, frustrationScore);

  let sentiment: SentimentTone = 'Neutral';
  if (posHits > negHits && frustrationScore < 38) {
    sentiment = 'Positive';
  } else if (negHits >= 1 || frustrationScore >= 46) {
    sentiment = 'Negative';
  }

  let estimatedPeople = Math.max(1, Number(explicitAffectedPeople) || 1);
  const multiPersonPatterns = [
    'everyone', 'all staff', 'entire floor', 'whole building', 'multiple lab',
    'dozens', '15+', '18 waiting', '20+', 'commuters', 'team', 'department-wide',
    'all users', 'personnel', 'students', 'staff',
  ];
  let multiPersonDetected = estimatedPeople >= 5;
  for (const p of multiPersonPatterns) {
    if (normalized.includes(p)) {
      multiPersonDetected = true;
      estimatedPeople = Math.max(estimatedPeople, 12);
      break;
    }
  }

  return {
    sentiment,
    frustrationScore,
    sentimentSignals: signals.length > 0 ? signals : [sentiment === 'Positive' ? 'constructive' : 'factual'],
    affectedPeopleCount: estimatedPeople,
    multiPersonDetected,
  };
}

const CATEGORY_RULES: Array<{
  category: ComplaintCategory;
  department: string;
  keywords: string[];
  defaultRootCause: string;
  defaultPrevention: string;
}> = [
  {
    category: 'Infrastructure',
    department: 'Facilities & Engineering',
    keywords: [
      'hvac', 'air', 'cooling', 'heating', 'chiller', 'temperature', 'water', 'leak',
      'plumbing', 'elevator', 'lift', 'lighting', 'power', 'electrical', 'roof', 'ventilation',
      'thermostat', 'damper', 'floor', 'restroom', 'building', 'oven', 'warm', 'heat', 'breeze', 'stuffy',
    ],
    defaultRootCause: 'Aging mechanical control hardware or deferred preventive maintenance cycle in shared building zone.',
    defaultPrevention: 'Schedule calibrated actuator inspection, sensor recalibration, and quarterly predictive maintenance.',
  },
  {
    category: 'Technical Issues',
    department: 'IT & Network Systems',
    keywords: [
      'sso', 'login', 'portal', 'wifi', 'network', 'vpn', 'server', 'timeout', 'session',
      'software', 'printer', 'database', 'outage', 'slow', 'bandwidth', 'authentication',
      'token', 'latency', 'error', 'crash', 'kicked', '401', 'expired',
    ],
    defaultRootCause: 'Infrastructure configuration mismatch, session timeout policy drift, or access point saturation.',
    defaultPrevention: 'Audit gateway timeout thresholds, deploy automated health-check failovers, and standardize firmware.',
  },
  {
    category: 'Transport',
    department: 'Campus & Fleet Transit',
    keywords: [
      'shuttle', 'bus', 'route', 'parking', 'traffic', 'transit', 'schedule', 'delay',
      'driver', 'stop', 'commute', 'crowded', 'overcrowded', 'vehicle', 'dispatch', 'wait', 'curb', 'bypassed', 'stranded',
    ],
    defaultRootCause: 'Fixed dispatch timetable failing to absorb peak shift-change demand and corridor bottlenecks.',
    defaultPrevention: 'Introduce peak-hour staggered dispatch buffers and real-time GPS headway balancing.',
  },
  {
    category: 'Security',
    department: 'Physical Security',
    keywords: [
      'badge', 'keycard', 'access', 'card', 'door', 'lock', 'camera', 'cctv', 'alarm', 'gate',
      'guard', 'entry', 'unauthorized', 'reader', 'scanner', 'perimeter', 'safety', 'rejected',
    ],
    defaultRootCause: 'Access controller synchronization drop or PoE power brownout across perimeter entry readers.',
    defaultPrevention: 'Upgrade access controller UPS backup, enforce automated cache sync checks, and inspect PoE switches.',
  },
  {
    category: 'Administration',
    department: 'Administration & Records',
    keywords: [
      'approval', 'reimbursement', 'form', 'payroll', 'document', 'certificate', 'policy',
      'desk', 'record', 'invoice', 'scheduling', 'onboarding', 'permit', 'compliance', 'paperwork',
    ],
    defaultRootCause: 'Manual multi-desk handoff bottleneck without automated SLA escalation or digital status tracking.',
    defaultPrevention: 'Consolidate intake into a single digital workflow with 48-hour SLA escalation alerts.',
  },
];

function ruleBasedClassify(
  title: string,
  description: string,
  location: string,
  requestedCategory?: string,
  affectedPeopleCount = 1
): {
  category: ComplaintCategory;
  department: string;
  priority: ComplaintPriority;
  rootCauseHypothesis: string;
  recommendedPrevention: string;
  confidence: number;
  confidenceFactors: string[];
  requiresImmediateAttention: boolean;
  detectedLanguage: ComplaintLanguage;
  translatedSummary?: string;
} {
  const { normalized, hasDevanagari } = normalizeForNlp(`${title} ${description} ${location}`);

  let bestRule = CATEGORY_RULES[0];
  let bestHits = 0;

  for (const rule of CATEGORY_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (normalized.includes(kw)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestRule = rule;
    }
  }

  let category: ComplaintCategory = bestHits > 0 ? bestRule.category : 'Other';
  let department = bestHits > 0 ? bestRule.department : 'Administration & Records';
  let rootCauseHypothesis =
    bestHits > 0
      ? bestRule.defaultRootCause
      : 'Localized operational friction requiring department triage and workflow inspection.';
  let recommendedPrevention =
    bestHits > 0
      ? bestRule.defaultPrevention
      : 'Document standard operating procedure and establish owner accountability checkpoints.';

  if (
    requestedCategory &&
    requestedCategory !== 'Auto-Detect' &&
    ['Infrastructure', 'Technical Issues', 'Administration', 'Transport', 'Security', 'Other'].includes(
      requestedCategory
    )
  ) {
    category = requestedCategory as ComplaintCategory;
    const matched = CATEGORY_RULES.find((r) => r.category === category);
    if (matched) {
      department = matched.department;
      if (bestHits === 0) {
        rootCauseHypothesis = matched.defaultRootCause;
        recommendedPrevention = matched.defaultPrevention;
      }
    }
  }

  const criticalTerms = ['fire', 'hazard', 'injury', 'locked out', 'security breach', 'outage', 'down', 'emergency', 'unsafe', 'flood'];
  const highTerms = ['repeated', 'every day', 'daily', 'chronic', 'blocked', 'failing', 'broken', 'timeout', 'missed', 'overcrowded', 'oven', 'stranded'];

  let priority: ComplaintPriority = 'Medium';
  if (criticalTerms.some((t) => normalized.includes(t)) || affectedPeopleCount >= 20) {
    priority = 'Critical';
  } else if (
    highTerms.some((t) => normalized.includes(t)) ||
    bestHits >= 3 ||
    affectedPeopleCount >= 5
  ) {
    priority = 'High';
  } else if (normalized.length < 60 && bestHits === 0) {
    priority = 'Low';
  }

  const requiresImmediateAttention = priority === 'Critical' || affectedPeopleCount >= 10;
  const confidence = Math.min(91, 64 + bestHits * 6);
  const detectedLanguage: ComplaintLanguage = hasDevanagari ? 'hi' : 'en';
  const translatedSummary = hasDevanagari
    ? `[Rule-Based Hindi Summary] Reported ${category} issue at ${location || 'site'} affecting ${affectedPeopleCount} person(s): ${rootCauseHypothesis}`
    : undefined;

  const concepts = extractSemanticConcepts(`${title} ${description}`);
  const confidenceFactors: string[] = [
    `Domain classification matched ${bestHits} ${category} indicator(s)`,
    ...(concepts.length > 0
      ? [`Semantic concept anchor: ${concepts.map((c) => c.label).join(', ')}`]
      : []),
    ...(affectedPeopleCount >= 5
      ? [`Multi-person operational impact (${affectedPeopleCount} affected)`]
      : []),
  ];

  return {
    category,
    department,
    priority,
    rootCauseHypothesis,
    recommendedPrevention,
    confidence,
    confidenceFactors,
    requiresImmediateAttention,
    detectedLanguage,
    translatedSummary,
  };
}

export async function analyzeComplaintWithIntelligence(
  input: {
    title: string;
    description: string;
    location: string;
    incidentDate?: string;
    category?: string;
    department?: string;
    language?: ComplaintLanguage;
    affectedPeopleCount?: number;
  },
  existingComplaints: Complaint[],
  existingClusters: RootCauseCluster[]
): Promise<PreSubmitAnalysis> {
  const similarComplaints = findSimilarComplaints(
    input.title,
    input.description,
    input.location,
    existingComplaints,
    undefined,
    input.incidentDate,
    input.category
  );

  const sentimentInfo = analyzeSentimentAndImpact(
    input.title,
    input.description,
    input.affectedPeopleCount
  );

  let matchedCluster: PreSubmitAnalysis['matchedCluster'];
  const topClustered = similarComplaints.find((m) => m.clusterId && m.similarityScore >= 34);
  if (topClustered?.clusterId) {
    const cluster = existingClusters.find((cl) => cl.id === topClustered.clusterId);
    if (cluster) {
      matchedCluster = {
        id: cluster.id,
        title: cluster.title,
        complaintCount: cluster.complaintIds.length,
        verificationStatus: cluster.verificationStatus,
      };
    }
  }

  const hasDevanagari = /[\u0900-\u097F]/.test(`${input.title} ${input.description}`);
  const detectedLanguage: ComplaintLanguage =
    input.language === 'hi' || hasDevanagari ? 'hi' : 'en';

  const ai = getGeminiClient();
  if (ai) {
    try {
      const clusterContext = existingClusters.map((c) => ({
        id: c.id,
        title: c.title,
        category: c.category,
        department: c.department,
        rootCause: c.rootCauseStatement,
      }));

      const prompt = `Analyze this incoming grievance (which may be in English or Hindi) and return structured classification, priority, sentiment, English translation summary if Hindi, root cause hypothesis, explainable confidence factors, and preventive recommendation.

Complaint Title: ${input.title}
Complaint Description: ${input.description}
Location: ${input.location}
Incident Date: ${input.incidentDate || 'Today'}
Reported People Affected: ${sentimentInfo.affectedPeopleCount}
Language Hint: ${detectedLanguage}
User Selected Category: ${input.category || 'Auto-Detect'}
User Selected Department: ${input.department || 'Auto-Assign'}

Existing Active Root Cause Clusters:
${JSON.stringify(clusterContext, null, 2)}

Top Similar Historical Complaints:
${JSON.stringify(similarComplaints, null, 2)}

Rules:
- Category MUST be one of: Infrastructure, Technical Issues, Administration, Transport, Security, Other.
- Priority MUST be one of: Critical, High, Medium, Low. Elevate priority if multiple people (>=5) are affected or urgent hazards exist.
- Department MUST be one of: Facilities & Engineering, IT & Network Systems, Campus & Fleet Transit, Administration & Records, Physical Security.
- Sentiment MUST be one of: Negative, Neutral, Positive.
- frustrationScore MUST be integer 0-100.
- confidenceFactors MUST be 2-4 concise plain-text reasons justifying the confidence percentage.
- If the complaint is written in Hindi, provide a concise English translation in translatedSummary; otherwise return empty string.
- Set matchedClusterId to one of the existing cluster IDs only if it stems from the same root cause (even if paraphrased).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedCategory: { type: Type.STRING },
              suggestedDepartment: { type: Type.STRING },
              suggestedPriority: { type: Type.STRING },
              sentiment: { type: Type.STRING },
              frustrationScore: { type: Type.INTEGER },
              translatedSummary: { type: Type.STRING },
              rootCauseHypothesis: { type: Type.STRING },
              recommendedPrevention: { type: Type.STRING },
              confidence: { type: Type.INTEGER },
              confidenceFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
              matchedClusterId: { type: Type.STRING },
            },
            required: [
              'suggestedCategory',
              'suggestedDepartment',
              'suggestedPriority',
              'sentiment',
              'frustrationScore',
              'rootCauseHypothesis',
              'recommendedPrevention',
              'confidence',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        suggestedCategory?: string;
        suggestedDepartment?: string;
        suggestedPriority?: string;
        sentiment?: string;
        frustrationScore?: number;
        translatedSummary?: string;
        rootCauseHypothesis?: string;
        recommendedPrevention?: string;
        confidence?: number;
        confidenceFactors?: string[];
        matchedClusterId?: string;
      };

      const validCategories: ComplaintCategory[] = [
        'Infrastructure',
        'Technical Issues',
        'Administration',
        'Transport',
        'Security',
        'Other',
      ];
      const validPriorities: ComplaintPriority[] = ['Critical', 'High', 'Medium', 'Low'];
      const validSentiments: SentimentTone[] = ['Negative', 'Neutral', 'Positive'];

      const fallbackRule = ruleBasedClassify(
        input.title,
        input.description,
        input.location,
        input.category,
        sentimentInfo.affectedPeopleCount
      );

      const suggestedCategory = validCategories.includes(parsed.suggestedCategory as ComplaintCategory)
        ? (parsed.suggestedCategory as ComplaintCategory)
        : fallbackRule.category;

      const suggestedPriority = validPriorities.includes(parsed.suggestedPriority as ComplaintPriority)
        ? (parsed.suggestedPriority as ComplaintPriority)
        : fallbackRule.priority;

      const sentiment = validSentiments.includes(parsed.sentiment as SentimentTone)
        ? (parsed.sentiment as SentimentTone)
        : sentimentInfo.sentiment;

      if (parsed.matchedClusterId) {
        const foundCluster = existingClusters.find((cl) => cl.id === parsed.matchedClusterId);
        if (foundCluster) {
          matchedCluster = {
            id: foundCluster.id,
            title: foundCluster.title,
            complaintCount: foundCluster.complaintIds.length,
            verificationStatus: foundCluster.verificationStatus,
          };
        }
      }

      const confidenceFactors =
        parsed.confidenceFactors && parsed.confidenceFactors.length > 0
          ? parsed.confidenceFactors
          : [
              ...fallbackRule.confidenceFactors,
              ...(matchedCluster ? [`Aligned with cluster ${matchedCluster.id}`] : []),
            ];

      return {
        suggestedCategory,
        suggestedDepartment: parsed.suggestedDepartment || fallbackRule.department,
        suggestedPriority,
        affectedPeopleCount: sentimentInfo.affectedPeopleCount,
        requiresImmediateAttention:
          suggestedPriority === 'Critical' || sentimentInfo.affectedPeopleCount >= 10,
        sentiment,
        frustrationScore: Math.min(100, Math.max(0, Number(parsed.frustrationScore) || sentimentInfo.frustrationScore)),
        sentimentSignals: sentimentInfo.sentimentSignals,
        detectedLanguage,
        translatedSummary: parsed.translatedSummary?.trim() || undefined,
        rootCauseHypothesis:
          parsed.rootCauseHypothesis || fallbackRule.rootCauseHypothesis,
        recommendedPrevention:
          parsed.recommendedPrevention || fallbackRule.recommendedPrevention,
        confidence: Math.min(98, Math.max(55, Number(parsed.confidence) || 84)),
        confidenceFactors,
        analysisSource: 'gemini_ai',
        notice: 'Generated by Gemini AI NLP model (unverified hypothesis until reviewed by an administrator).',
        similarComplaints,
        matchedCluster,
      };
    } catch (err) {
      console.warn('Gemini complaint analysis fallback to rule-based engine:', err);
    }
  }

  const ruleResult = ruleBasedClassify(
    input.title,
    input.description,
    input.location,
    input.category,
    sentimentInfo.affectedPeopleCount
  );

  const confidenceFactors = [
    ...ruleResult.confidenceFactors,
    ...(similarComplaints[0]
      ? [
          `Semantic similarity ${similarComplaints[0].similarityScore}% with ${similarComplaints[0].complaintId}`,
        ]
      : []),
    ...(matchedCluster
      ? [`Historical cluster alignment: ${matchedCluster.id} (${matchedCluster.complaintCount} reports)`]
      : []),
  ];

  return {
    suggestedCategory: ruleResult.category,
    suggestedDepartment:
      input.department && input.department !== 'Auto-Assign'
        ? input.department
        : ruleResult.department,
    suggestedPriority: ruleResult.priority,
    affectedPeopleCount: sentimentInfo.affectedPeopleCount,
    requiresImmediateAttention: ruleResult.requiresImmediateAttention,
    sentiment: sentimentInfo.sentiment,
    frustrationScore: sentimentInfo.frustrationScore,
    sentimentSignals: sentimentInfo.sentimentSignals,
    detectedLanguage: ruleResult.detectedLanguage,
    translatedSummary: ruleResult.translatedSummary,
    rootCauseHypothesis: ruleResult.rootCauseHypothesis,
    recommendedPrevention: ruleResult.recommendedPrevention,
    confidence: Math.min(94, ruleResult.confidence + (matchedCluster ? 4 : 0)),
    confidenceFactors,
    analysisSource: 'rule_based',
    notice: 'Generated by deterministic Semantic Concept + Rule-Based NLP engine (live Gemini API key not configured).',
    similarComplaints,
    matchedCluster,
  };
}

export async function answerIntelligenceQuestion(
  question: string,
  analytics: AnalyticsSummary,
  complaints: Complaint[],
  clusters: RootCauseCluster[],
  preventiveActions: PreventiveAction[]
): Promise<AssistantResponse> {
  const ai = getGeminiClient();

  if (ai) {
    try {
      const compactComplaints = complaints.slice(0, 30).map((c) => ({
        id: c.id,
        title: c.title,
        category: c.category,
        department: c.department,
        location: c.location,
        status: c.status,
        priority: c.priority,
        sentiment: c.sentiment,
        frustrationScore: c.frustrationScore,
        isRepeat: c.isRepeatComplaint,
        escalated: c.escalated,
        clusterId: c.clusterId,
        incidentDate: c.incidentDate,
      }));

      const compactClusters = clusters.map((cl) => ({
        id: cl.id,
        title: cl.title,
        category: cl.category,
        department: cl.department,
        count: cl.complaintIds.length,
        verified: cl.verificationStatus === 'admin_verified',
        rootCause: cl.rootCauseStatement,
        recurrenceAlert: cl.recurrenceAlert,
        recommendedPreventiveAction: cl.recommendedPreventiveAction,
      }));

      const compactActions = preventiveActions.map((pa) => ({
        id: pa.id,
        clusterId: pa.clusterId,
        title: pa.title,
        status: pa.status,
        department: pa.department,
        preCount: pa.preActionComplaints,
        postCount: pa.postActionComplaints,
        effectivenessRate: pa.effectivenessRate,
        recurredAfterAction: pa.recurrenceDetectedAfterAction,
      }));

      const prompt = `You are the GRIP Intelligence Assistant for the GRIP AI Grievance Root Cause & Prevention platform.
Answer the administrator's question strictly using the provided live dataset, Prevention Effectiveness Score (PES), Cross-Department Relationship Engine links, department scorecard, predictive estimates, sentiment metrics, and preventive action records.
Cite specific Cluster IDs (CLU-xxx), Action IDs (PA-xxx), and Complaint IDs (GRV-2026-xxxx).
Label any future risk projection as an estimate, not a guaranteed outcome.

Question: "${question}"

Live KPIs: ${JSON.stringify(analytics.kpis)}
Prevention Effectiveness Score (PES): ${JSON.stringify(analytics.pesMetrics)}
Cross-Department & Temporal Relationships: ${JSON.stringify(analytics.crossRelationships)}
Department Scorecard: ${JSON.stringify(analytics.departmentScorecard)}
Predictive Estimates: ${JSON.stringify(analytics.predictiveAnalytics)}
Sentiment Breakdown: ${JSON.stringify(analytics.sentimentBreakdown)}
Monthly Trends: ${JSON.stringify(analytics.monthlyTrends)}
Root Cause Clusters: ${JSON.stringify(compactClusters)}
Preventive Actions: ${JSON.stringify(compactActions)}
Recent Complaints: ${JSON.stringify(compactComplaints)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              referencedClusterIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              referencedComplaintIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedFollowUps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['answer', 'referencedClusterIds', 'referencedComplaintIds', 'suggestedFollowUps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<AssistantResponse>;
      if (parsed.answer) {
        return {
          answer: parsed.answer,
          source: 'gemini_ai',
          sourceNote: 'GRIP Intelligence Assistant (Gemini AI grounded on live SQLite records).',
          referencedClusterIds: parsed.referencedClusterIds ?? [],
          referencedComplaintIds: parsed.referencedComplaintIds ?? [],
          suggestedFollowUps: parsed.suggestedFollowUps ?? [
            'Which department needs improvement?',
            'Have previous preventive actions worked?',
          ],
        };
      }
    } catch (err) {
      console.warn('Gemini assistant fallback to rule-based synthesizer:', err);
    }
  }

  // Live-data deterministic rule-based analytical synthesizer
  const q = question.toLowerCase();
  const sortedClusters = [...clusters].sort((a, b) => b.complaintIds.length - a.complaintIds.length);
  const lowestScoreDept = [...analytics.departmentScorecard].sort((a, b) => a.score - b.score)[0];
  const highestRiskPred = [...analytics.predictiveAnalytics].sort(
    (a, b) => b.estimatedRecurrenceProbability - a.estimatedRecurrenceProbability
  )[0];
  const recurredActions = preventiveActions.filter((p) => p.recurrenceDetectedAfterAction);
  const effectiveActions = preventiveActions.filter((p) => p.effectivenessRate >= 75);

  let answer = '';
  let referencedClusterIds: string[] = [];
  let referencedComplaintIds: string[] = [];

  if (q.includes('increas') || q.includes('trend') || q.includes('why')) {
    const rising = analytics.predictiveAnalytics.filter((p) => p.growthPercent > 0);
    const recent = analytics.monthlyTrends.slice(-2);
    const delta = recent.length === 2 ? recent[1].total - recent[0].total : 0;
    referencedClusterIds = sortedClusters.slice(0, 3).map((c) => c.id);
    answer =
      `Across the last two reporting periods, monthly volume shifted by ${delta >= 0 ? `+${delta}` : delta} complaints. ` +
      `Predictive Trend Estimate (not a guarantee): ${
        rising.length > 0
          ? rising
              .map(
                (r) =>
                  `${r.category} (+${r.growthPercent}% recent growth, ${r.estimatedRecurrenceProbability}% est. recurrence risk)`
              )
              .join('; ')
          : 'Volumes are stabilizing across most categories.'
      }\n\nPrimary underlying drivers:\n` +
      sortedClusters
        .slice(0, 3)
        .map((c) => `• ${c.id} (${c.title}): ${c.rootCauseStatement}`)
        .join('\n');
  } else if (q.includes('repeat') || q.includes('occur')) {
    const activeRepeats = sortedClusters.filter((c) => c.complaintIds.length >= 2);
    referencedClusterIds = activeRepeats.map((c) => c.id);
    referencedComplaintIds = activeRepeats.flatMap((c) => c.complaintIds.slice(0, 2));
    answer =
      `Repeat complaint rate is currently ${analytics.kpis.repeatRatePercent}% (${analytics.kpis.repeatedComplaints} of ${analytics.kpis.totalComplaints} complaints). The most active recurring problem clusters are:\n\n` +
      activeRepeats
        .map(
          (c, i) =>
            `${i + 1}. ${c.id} — ${c.title} (${c.complaintIds.length} reports, ${c.recurrenceVelocity}) in ${c.department}.`
        )
        .join('\n');
  } else if (q.includes('common') || q.includes('root cause') || q.includes('top')) {
    const top5 = sortedClusters.slice(0, 5);
    referencedClusterIds = top5.map((c) => c.id);
    answer =
      `Top ${top5.length} root causes driving platform volume:\n\n` +
      top5
        .map(
          (c, i) =>
            `${i + 1}. ${c.title} (${c.id}, ${c.complaintIds.length} reports, ${
              c.verificationStatus === 'admin_verified' ? 'Admin Verified' : 'AI/Rule Hypothesis'
            }): ${c.rootCauseStatement}`
        )
        .join('\n');
  } else if (q.includes('department') || q.includes('improvement') || q.includes('score')) {
    const deptClusters = sortedClusters.filter((c) => c.department === lowestScoreDept?.department);
    referencedClusterIds = deptClusters.map((c) => c.id);
    answer = lowestScoreDept
      ? `Based on the Department Performance Scorecard (balancing resolution speed, repeat frequency, and preventive completion), ${lowestScoreDept.department} currently needs the most improvement with a scorecard index of ${lowestScoreDept.score}/100.\n\n• Pending Backlog: ${lowestScoreDept.pending}\n• Repeat Frequency: ${lowestScoreDept.repeatFrequencyPercent}%\n• Preventive Completion: ${lowestScoreDept.preventiveCompletionPercent}%\n• Active Clusters: ${
          deptClusters.map((c) => `${c.id} (${c.title})`).join(', ') || 'None'
        }`
      : 'No department scorecard records available.';
  } else if (q.includes('worked') || q.includes('previous') || q.includes('effective') || q.includes('pes')) {
    referencedClusterIds = preventiveActions.map((p) => p.clusterId);
    answer =
      `Prevention Effectiveness Score (PES) is currently ${analytics.pesMetrics.score}% (${analytics.pesMetrics.verifiedEffectiveCount} verified effective, ${analytics.pesMetrics.recurredCount} recurred).\n\n` +
      `• Working Measures (${effectiveActions.length}): ${
        effectiveActions
          .map((a) => `${a.id} (${a.status} — ${a.effectivenessRate}% reduction, ${a.postActionComplaints} post-fix reports)`)
          .join('; ') || 'None yet'
      }\n` +
      `• Ineffective / Recurred (${recurredActions.length}): ${
        recurredActions
          .map((a) => `${a.id} (${a.title} — ${a.postActionComplaints} recurrence(s) detected after closure)`)
          .join('; ') || 'None'
      }`;
  } else if (q.includes('prevent') || q.includes('implement')) {
    const priorityClusters = sortedClusters.filter((c) => c.recurrenceAlert);
    referencedClusterIds = priorityClusters.map((c) => c.id);
    answer =
      `Recommended immediate preventive actions for active recurrence alerts:\n\n` +
      (priorityClusters.length ? priorityClusters : sortedClusters.slice(0, 3))
        .map((c, idx) => `${idx + 1}. [${c.department}] ${c.id}: ${c.recommendedPreventiveAction}`)
        .join('\n');
  } else {
    referencedClusterIds = sortedClusters.slice(0, 3).map((c) => c.id);
    answer =
      `GRIP AI Live Intelligence Brief:\n` +
      `• Total Complaints: ${analytics.kpis.totalComplaints} (${analytics.kpis.criticalComplaints} Critical, ${analytics.kpis.overdueComplaints} Overdue)\n` +
      `• Repeat Rate: ${analytics.kpis.repeatRatePercent}% | Prevention Effectiveness Score (PES): ${analytics.pesMetrics.score}%\n` +
      `• Cross-Department / Zone Links Detected: ${analytics.crossRelationships.length}\n` +
      `• User Satisfaction: ${analytics.kpis.userSatisfactionScore}/5\n` +
      `• Highest Est. Recurrence Risk: ${highestRiskPred?.category ?? 'N/A'} (${highestRiskPred?.estimatedRecurrenceProbability ?? 0}% estimate — not a guaranteed outcome).`;
  }

  return {
    answer,
    source: 'rule_based',
    sourceNote: 'Deterministic NLP analysis grounded on live SQLite records (Gemini API key not configured).',
    referencedClusterIds,
    referencedComplaintIds,
    suggestedFollowUps: [
      'Why are complaints increasing?',
      'Which department needs improvement?',
      'Have previous preventive actions worked?',
    ],
  };
}
