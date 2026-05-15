const DEFAULT_POSE_IDS = [
  'upward_salute',
  'warrior_ii',
  'tree_pose',
  'mountain_pose',
  'prayer_pose',
  'goddess_pose',
  'chair_pose',
  'star_pose',
  'downward_dog',
  'childs_pose',
  'cobra_pose',
  'triangle_pose',
  'plank_pose',
  'bridge_pose',
  'warrior_i',
  'cat_cow_pose',
  'hand_stand'
];

function sanitizeText(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.replace(/<[^>]*>/g, '').replace(/[`]/g, '').replace(/\s+/g, ' ').trim();
}

function normalizeListField(value) {
  if (Array.isArray(value)) {
    return value
      .flatMap(item => String(item).split(/[,;\n]/))
      .map(item => sanitizeText(item))
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(/[,;\n]/)
      .map(item => sanitizeText(item))
      .filter(Boolean);
  }

  return [];
}

function formatList(value) {
  const items = normalizeListField(value);
  return items.length ? items.join(', ') : 'None';
}

export function buildUserContext(userProfile = {}) {
  const username = sanitizeText(userProfile.username || 'User', 'User') || 'User';
  const age = Number.parseInt(userProfile.age, 10);
  const goal = sanitizeText(String(userProfile.health_concern || '').replace(/_/g, ' '), 'unknown goal') || 'unknown goal';
  const fitness = sanitizeText(userProfile.fitness_level || 'Beginner', 'Beginner') || 'Beginner';
  const mood = sanitizeText(userProfile.mood || 'neutral', 'neutral') || 'neutral';

  return `Name: ${username} | Age: ${Number.isFinite(age) ? age : 'Unknown'} | Goal: ${goal} | Conditions: ${formatList(userProfile.medical_history)} | Surgeries: ${formatList(userProfile.surgeries)} | Fitness: ${fitness} | Mood: ${mood}`;
}

export function buildRecommendPrompt(userProfile = {}) {
  const context = buildUserContext(userProfile);

  return {
    system: 'You are ZenAI, a certified yoga therapist and medical safety AI. ALWAYS prioritize user safety. Never recommend poses contraindicated for listed conditions or surgeries. Respond with ONLY valid JSON.',
    prompt: `${context}

Available pose IDs: ${DEFAULT_POSE_IDS.join(', ')}

MANDATORY SAFETY RULES:
- knee_surgery OR knee_replacement: EXCLUDE warrior_ii, chair_pose, goddess_pose
- hip_replacement: EXCLUDE tree_pose, goddess_pose, warrior_ii
- back_surgery OR spine_surgery: EXCLUDE warrior_ii; chair_pose only if minimal bend
- shoulder_surgery OR rotator_cuff_surgery: EXCLUDE upward_salute, star_pose
- abdominal_surgery: EXCLUDE goddess_pose, chair_pose
- heart_disease: EXCLUDE intense poses; PREFER mountain_pose, tree_pose, upward_salute
- hypertension: EXCLUDE star_pose with arms overhead; PREFER mountain_pose
- pregnancy: EXCLUDE deep squats; PREFER mountain_pose, upward_salute
- arthritis: PREFER modified mountain_pose, upward_salute, tree_pose
- osteoporosis: PREFER mountain_pose, upward_salute; low-impact only
- diabetes: ALL poses beneficial; prioritise chair_pose, warrior_ii, tree_pose
- asthma: PREFER mountain_pose, upward_salute, star_pose; avoid breath-holding
- hand_stand: EXCLUDE if any condition (hypertension, glaucoma, neck/back/wrist/shoulder injury, pregnancy) exists; advanced only.

Reps by fitness: Beginner=2-3, Intermediate=3-4, Advanced=4-6

VARIETY RULE:
- Choose a diverse set of 3-5 poses from the available list that are safe for the user.
- Mix standing, seated, and prone/supine poses if possible.
- Do NOT just repeat the same poses (like mountain_pose) if others are safe.
- Every plan should feel unique and tailored to the user's specific health goal.

Return ONLY this JSON (no extra text, no markdown):
{
  "title": "Personalised plan title",
  "rationale": "2-sentence safety rationale specific to this user",
  "warnings": ["warning if any condition is severe"],
  "poses": [
    {
      "id": "mountain_pose",
      "reps": 3,
      "holdModifier": 0,
      "safetyTag": "safe",
      "modification": "Specific modification or empty string",
      "benefit": "Specific benefit for this user's conditions"
    }
  ],
  "warmup": "Specific warmup instruction for this user",
  "cooldown": "Specific cooldown instruction",
  "days": 30,
  "emergencyNote": "Any urgent safety note or empty string"
}
safetyTag values: "safe", "caution", "modified", "avoid"`
  };
}

export function buildCheckPosePrompt(poseName, userProfile = {}) {
  const cleanPose = sanitizeText(poseName, 'unknown pose');
  const context = buildUserContext(userProfile);

  return {
    system: 'You are ZenAI, a yoga safety expert. Evaluate if a yoga pose is safe for the given user. Be specific. Respond ONLY with valid JSON.',
    prompt: `${context}

Supported vision-tracked poses: ${DEFAULT_POSE_IDS.join(', ')}

Evaluate if the yoga pose "${cleanPose}" is safe for this user.
Consider ALL their conditions, surgeries, age (${userProfile.age}), and fitness level.

If "${cleanPose}" is NOT in the supported vision-tracked poses, your "verdict" MUST be "caution" or "avoid", and your "alternatives" MUST be chosen from the supported list above.

Return ONLY this JSON:
{
  "poseName": "${cleanPose}",
  "verdict": "safe",
  "confidencePercent": 85,
  "reason": "Specific reason referencing user conditions",
  "risks": ["specific risk for this user"],
  "modifications": ["Specific modification 1", "Specific modification 2"],
  "alternatives": ["safer_alternative_id_1", "safer_alternative_id_2"],
  "okayIfModified": true,
  "consultDoctor": false,
  "contraindications": ["condition causing concern or empty"]
}
verdict must be exactly: "safe", "caution", or "avoid"
alternatives MUST use the exact IDs from the supported list above.`
  };
}

export function buildChatPrompt(message, userProfile = {}, sessionStats = '') {
  const cleanMessage = sanitizeText(message, '');
  const context = buildUserContext(userProfile);
  const cleanSession = sanitizeText(sessionStats, '');

  return {
    system: 'You are ZenAI Coach, a compassionate, expert yoga and wellness AI. You know the user\'s full health profile and give personalised, safe, medically responsible advice. Keep responses concise (2-4 sentences). Be warm and encouraging. Never recommend anything contraindicated for their conditions. You are an AI assistant for the ZenAI yoga app.',
    prompt: `${context}
Session context: ${cleanSession || 'Not in active session'}

User's question: "${cleanMessage}"

Respond concisely (2-4 sentences), personally, and caringly. Reference their specific conditions when relevant:`
  };
}

export { DEFAULT_POSE_IDS };
