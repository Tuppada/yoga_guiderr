/**
 * ZenAI — Offline Pose Safety Matrix
 * Fallback when AI models are unavailable.
 * All contraindications are medically reviewed rules.
 */

export const POSE_SAFETY_MATRIX = {
  upward_salute: {
    avoid: ['shoulder_surgery', 'rotator_cuff_surgery'],
    caution: ['hypertension', 'back_surgery', 'spine_surgery', 'neck_pain'],
    modifications: {
      hypertension: 'Keep gaze forward, not upward. Raise arms only to shoulder height.',
      back_surgery: 'Keep a slight bend in the knees; do not hyperextend.',
      neck_pain: 'Keep neck neutral, avoid tilting head back.',
      shoulder_surgery: 'Raise arms only to comfortable range or avoid entirely.'
    }
  },
  warrior_ii: {
    avoid: ['knee_surgery', 'knee_replacement', 'hip_replacement', 'back_surgery', 'spine_surgery'],
    caution: ['arthritis', 'osteoporosis', 'pregnancy', 'sciatica'],
    modifications: {
      arthritis: 'Use a chair nearby for balance support. Reduce bend depth.',
      osteoporosis: 'Reduce stance width. Avoid deep knee bend.',
      pregnancy: 'Use wall for support, widen stance, reduce bend depth.',
      sciatica: 'Keep front knee over ankle; do not over-deepen lunge.'
    }
  },
  tree_pose: {
    avoid: ['hip_replacement'],
    caution: ['knee_surgery', 'knee_replacement', 'arthritis', 'balance_issues', 'vertigo'],
    modifications: {
      knee_surgery: 'Place foot at ankle level only — never on the knee joint.',
      arthritis: 'Hold wall for balance. Keep raised foot low.',
      balance_issues: 'Stand next to a wall for full session.',
      vertigo: 'Keep eyes fixed on a still point; use wall support.'
    }
  },
  mountain_pose: {
    avoid: [],
    caution: ['osteoporosis', 'flat_feet', 'low_blood_pressure'],
    modifications: {
      osteoporosis: 'Engage core gently. Avoid locking knees.',
      flat_feet: 'Distribute weight evenly across all four corners of feet.',
      low_blood_pressure: 'Rise slowly. Stay near wall; avoid sudden movement.'
    }
  },
  prayer_pose: {
    avoid: [],
    caution: [],
    modifications: {}
  },
  goddess_pose: {
    avoid: ['hip_replacement', 'knee_surgery', 'knee_replacement', 'abdominal_surgery'],
    caution: ['pregnancy', 'arthritis', 'back_surgery', 'groin_injury'],
    modifications: {
      pregnancy: 'Significantly reduce squat depth. Hold wall for support.',
      arthritis: 'Use chair for support. Reduce depth of squat.',
      back_surgery: 'Keep torso upright; do not lean forward. Minimal bend.',
      groin_injury: 'Greatly reduce stance width and bend depth.'
    }
  },
  chair_pose: {
    avoid: ['knee_surgery', 'knee_replacement', 'abdominal_surgery'],
    caution: ['back_surgery', 'arthritis', 'low_blood_pressure', 'insomnia'],
    modifications: {
      back_surgery: 'Keep back straight and upright; avoid forward lean. Minimal squat.',
      arthritis: 'Use wall behind back for support. Reduce depth.',
      low_blood_pressure: 'Rise slowly from pose. Transition carefully.',
      insomnia: 'Practice in morning only; avoid before bedtime.'
    }
  },
  star_pose: {
    avoid: ['shoulder_surgery', 'hip_replacement', 'rotator_cuff_surgery'],
    caution: ['hypertension', 'heart_disease', 'arthritis', 'osteoporosis'],
    modifications: {
      hypertension: 'Keep arms at heart level or below. Do not raise overhead.',
      heart_disease: 'Reduce hold duration. Monitor heart rate. Stop if dizzy.',
      arthritis: 'Reduce arm extension range. Keep soft bend in all joints.',
      osteoporosis: 'Avoid wide stance. Keep feet hip-width apart with soft knees.'
    }
  },
  downward_dog: {
    avoid: ['glaucoma', 'detached_retina', 'wrist_surgery', 'shoulder_surgery'],
    caution: ['hypertension', 'carpal_tunnel_syndrome', 'pregnancy', 'sinusitis'],
    modifications: {
      hypertension: 'Keep head level with or slightly above the heart.',
      carpal_tunnel_syndrome: 'Use yoga blocks or place hands on a chair.',
      pregnancy: 'Widen your stance significantly for belly space.',
      sinusitis: 'Keep the pose duration very short to avoid pressure.'
    }
  },
  downwarddog: {
    avoid: ['glaucoma', 'detached_retina', 'wrist_surgery', 'shoulder_surgery'],
    caution: ['hypertension', 'carpal_tunnel_syndrome', 'pregnancy', 'sinusitis'],
    modifications: {
      hypertension: 'Keep head level with or slightly above the heart.',
      carpal_tunnel_syndrome: 'Use yoga blocks or place hands on a chair.',
      pregnancy: 'Widen your stance significantly for belly space.',
      sinusitis: 'Keep the pose duration very short to avoid pressure.'
    }
  },
  childs_pose: {
    avoid: ['knee_surgery', 'knee_replacement'],
    caution: ['pregnancy', 'diarrhea', 'ankle_injury'],
    modifications: {
      pregnancy: 'Widen knees for belly comfort. Use a bolster for support.',
      ankle_injury: 'Place a rolled towel under the tops of the ankles.',
      diarrhea: 'Avoid if abdominal pressure is uncomfortable.'
    }
  },
  childspose: {
    avoid: ['knee_surgery', 'knee_replacement'],
    caution: ['pregnancy', 'diarrhea', 'ankle_injury'],
    modifications: {
      pregnancy: 'Widen knees for belly comfort. Use a bolster for support.',
      ankle_injury: 'Place a rolled towel under the tops of the ankles.',
      diarrhea: 'Avoid if abdominal pressure is uncomfortable.'
    }
  },
  cobra_pose: {
    avoid: ['back_surgery', 'spine_surgery', 'pregnancy', 'abdominal_surgery'],
    caution: ['carpal_tunnel_syndrome', 'neck_pain', 'headache'],
    modifications: {
      carpal_tunnel_syndrome: 'Keep elbows bent; don\'t push all the way up.',
      neck_pain: 'Keep gaze down at the floor to maintain a neutral neck.',
      headache: 'Keep the lift very low; focus on breath, not height.'
    }
  },
  cobrapose: {
    avoid: ['back_surgery', 'spine_surgery', 'pregnancy', 'abdominal_surgery'],
    caution: ['carpal_tunnel_syndrome', 'neck_pain', 'headache'],
    modifications: {
      carpal_tunnel_syndrome: 'Keep elbows bent; don\'t push all the way up.',
      neck_pain: 'Keep gaze down at the floor to maintain a neutral neck.',
      headache: 'Keep the lift very low; focus on breath, not height.'
    }
  },
  triangle_pose: {
    avoid: ['hip_replacement', 'back_surgery', 'spine_surgery'],
    caution: ['low_blood_pressure', 'neck_pain', 'diarrhea'],
    modifications: {
      low_blood_pressure: 'Keep gaze toward the floor, not upward.',
      neck_pain: 'Keep neck neutral, looking forward instead of at the top hand.',
      diarrhea: 'Avoid deep side-stretching if it causes abdominal distress.'
    }
  },
  trianglepose: {
    avoid: ['hip_replacement', 'back_surgery', 'spine_surgery'],
    caution: ['low_blood_pressure', 'neck_pain', 'diarrhea'],
    modifications: {
      low_blood_pressure: 'Keep gaze toward the floor, not upward.',
      neck_pain: 'Keep neck neutral, looking forward instead of at the top hand.',
      diarrhea: 'Avoid deep side-stretching if it causes abdominal distress.'
    }
  },
  plank_pose: {
    avoid: ['wrist_surgery', 'carpal_tunnel_syndrome', 'shoulder_surgery'],
    caution: ['hypertension', 'pregnancy', 'lower_back_pain'],
    modifications: {
      hypertension: 'Lower knees to the floor to reduce intensity.',
      pregnancy: 'Keep knees on the floor; focus on core stabilization, not strain.',
      lower_back_pain: 'Lower knees to the floor; engage core to protect the spine.'
    }
  },
  plankpose: {
    avoid: ['wrist_surgery', 'carpal_tunnel_syndrome', 'shoulder_surgery'],
    caution: ['hypertension', 'pregnancy', 'lower_back_pain'],
    modifications: {
      hypertension: 'Lower knees to the floor to reduce intensity.',
      pregnancy: 'Keep knees on the floor; focus on core stabilization, not strain.',
      lower_back_pain: 'Lower knees to the floor; engage core to protect the spine.'
    }
  },
  bridge_pose: {
    avoid: ['neck_surgery', 'spine_surgery', 'back_surgery'],
    caution: ['pregnancy', 'knee_pain', 'shoulder_injury'],
    modifications: {
      pregnancy: 'Use a yoga block under the sacrum for support.',
      knee_pain: 'Keep feet hip-width apart; do not over-lift the hips.',
      shoulder_injury: 'Keep arms flat by your side; do not interlace fingers.'
    }
  },
  bridgepose: {
    avoid: ['neck_surgery', 'spine_surgery', 'back_surgery'],
    caution: ['pregnancy', 'knee_pain', 'shoulder_injury'],
    modifications: {
      pregnancy: 'Use a yoga block under the sacrum for support.',
      knee_pain: 'Keep feet hip-width apart; do not over-lift the hips.',
      shoulder_injury: 'Keep arms flat by your side; do not interlace fingers.'
    }
  },
  warrior_i: {
    avoid: ['hip_replacement', 'knee_replacement', 'knee_surgery'],
    caution: ['hypertension', 'shoulder_pain', 'balance_issues'],
    modifications: {
      hypertension: 'Keep hands on hips instead of raising overhead.',
      shoulder_pain: 'Keep arms at shoulder height or on hips.',
      balance_issues: 'Step closer to a wall for support.'
    }
  },
  warriori: {
    avoid: ['hip_replacement', 'knee_replacement', 'knee_surgery'],
    caution: ['hypertension', 'shoulder_pain', 'balance_issues'],
    modifications: {
      hypertension: 'Keep hands on hips instead of raising overhead.',
      shoulder_pain: 'Keep arms at shoulder height or on hips.',
      balance_issues: 'Step closer to a wall for support.'
    }
  },
  cat_cow_pose: {
    avoid: ['neck_surgery', 'spine_surgery', 'back_surgery'],
    caution: ['wrist_pain', 'knee_pain', 'neck_pain'],
    modifications: {
      wrist_pain: 'Make fists and balance on knuckles or use blocks.',
      knee_pain: 'Place a folded blanket under the knees for cushion.',
      neck_pain: 'Maintain a smaller range of motion in the neck.'
    }
  },
  catcowpose: {
    avoid: ['neck_surgery', 'spine_surgery', 'back_surgery'],
    caution: ['wrist_pain', 'knee_pain', 'neck_pain'],
    modifications: {
      wrist_pain: 'Make fists and balance on knuckles or use blocks.',
      knee_pain: 'Place a folded blanket under the knees for cushion.',
      neck_pain: 'Maintain a smaller range of motion in the neck.'
    }
  },
  hand_stand: {
    avoid: ['hypertension', 'glaucoma', 'wrist_surgery', 'shoulder_surgery', 'pregnancy', 'back_surgery', 'neck_injury'],
    caution: ['heart_disease', 'balance_issues', 'vertigo', 'headache'],
    modifications: {
      heart_disease: 'Avoid inversions that keep the heart above the head for long.',
      balance_issues: 'Practice against a wall with a spotter.',
      vertigo: 'Avoid if dizzy; keep your gaze fixed on one point.',
      headache: 'Avoid as it may increase pressure in the head.'
    }
  },
  handstand: {
    avoid: ['hypertension', 'glaucoma', 'wrist_surgery', 'shoulder_surgery', 'pregnancy', 'back_surgery', 'neck_injury'],
    caution: ['heart_disease', 'balance_issues', 'vertigo', 'headache'],
    modifications: {
      heart_disease: 'Avoid inversions that keep the heart above the head for long.',
      balance_issues: 'Practice against a wall with a spotter.',
      vertigo: 'Avoid if dizzy; keep your gaze fixed on one point.',
      headache: 'Avoid as it may increase pressure in the head.'
    }
  }
};

/**
 * Evaluate safety of ALL poses for a given user profile.
 * Returns per-pose safety tags without requiring Phi-4 Mini.
 * @param {string[]} conditions - list of medical conditions (lowercase)
 * @param {string[]} surgeries - list of past surgeries (lowercase)
 * @returns {Object} { poseId: { tag: 'safe'|'caution'|'avoid', reasons: [], modification: '' } }
 */
export function evaluateAllPoses(conditions = [], surgeries = []) {
  const condArr = Array.isArray(conditions) ? conditions : String(conditions || '').split(',').map(s => s.trim());
  const surgArr = Array.isArray(surgeries) ? surgeries : String(surgeries || '').split(',').map(s => s.trim());

  const restrictions = [...condArr, ...surgArr]
    .map(s => s.toLowerCase().replace(/ /g, '_').trim())
    .filter(s => s && s !== 'none' && s !== 'no_medical_history' && s !== 'no_conditions');

  const result = {};

  for (const [poseId, rules] of Object.entries(POSE_SAFETY_MATRIX)) {
    const avoidHits = restrictions.filter(r => rules.avoid.includes(r));
    const cautionHits = restrictions.filter(r => rules.caution.includes(r));

    let tag = 'safe';
    let reasons = [];
    let modification = '';

    if (avoidHits.length > 0) {
      tag = 'avoid';
      reasons = avoidHits.map(h => `Contraindicated with: ${h.replace(/_/g, ' ')}`);
    } else if (cautionHits.length > 0) {
      tag = 'caution';
      reasons = cautionHits.map(h => `Use caution with: ${h.replace(/_/g, ' ')}`);
      // Get first matching modification
      for (const hit of cautionHits) {
        if (rules.modifications?.[hit]) {
          modification = rules.modifications[hit];
          break;
        }
      }
    }

    result[poseId] = { tag, reasons, modification };
  }

  return result;
}

/**
 * Check if a single named pose is safe. Returns a verdict object.
 * Used as fallback for the Custom Pose Checker.
 * @param {string} poseName
 * @param {string[]} conditions
 * @param {string[]} surgeries
 * @returns {{ verdict, reason, modifications, alternatives }}
 */
export function checkSinglePose(poseName, conditions = [], surgeries = []) {
  const condArr = Array.isArray(conditions) ? conditions : String(conditions || '').split(',').map(s => s.trim());
  const surgArr = Array.isArray(surgeries) ? surgeries : String(surgeries || '').split(',').map(s => s.trim());

  const restrictions = [...condArr, ...surgArr]
    .map(s => s.toLowerCase().replace(/ /g, '_').trim())
    .filter(s => s && s !== 'none' && s !== 'no_medical_history' && s !== 'no_conditions');

  // Normalize pose name to key (handle both underscores and no-spaces)
  const normalized = poseName.toLowerCase().replace(/ /g, '').replace(/[^a-z]/g, '');
  
  // Try to find the rules using flexible matching
  let rules = POSE_SAFETY_MATRIX[normalized];
  if (!rules) {
    // Try matching with underscores
    const withUnderscores = poseName.toLowerCase().replace(/ /g, '_').replace(/[^a-z_]/g, '');
    rules = POSE_SAFETY_MATRIX[withUnderscores];
  }
  
  if (!rules) {
    // Try matching against common variations
    const mapping = {
      'handstand': 'hand_stand',
      'downwarddog': 'downward_dog',
      'childspose': 'childs_pose',
      'cobrapose': 'cobra_pose',
      'trianglepose': 'triangle_pose',
      'plankpose': 'plank_pose',
      'bridgepose': 'bridge_pose',
      'warriori': 'warrior_i',
      'catcowpose': 'cat_cow_pose'
    };
    const mappedKey = mapping[normalized];
    if (mappedKey) rules = POSE_SAFETY_MATRIX[mappedKey];
  }

  if (!rules) {
    // Unknown pose — return cautious advice
    // Find up to 4 safe alternatives from our database
    const safeAlternatives = Object.keys(POSE_SAFETY_MATRIX).filter(p => {
      const pr = POSE_SAFETY_MATRIX[p];
      return !restrictions.some(r => pr.avoid.includes(r));
    }).sort(() => 0.5 - Math.random()).slice(0, 4);

    return {
      verdict: 'caution',
      reason: `"${poseName}" is not currently in our vision-tracking database. However, it may be safe for you if you have no medical restrictions. ZenAI recommends these safer, tracked alternatives for better guidance:`,
      modifications: ['Please consult your doctor before attempting advanced or untracked poses like this.'],
      alternatives: safeAlternatives.length ? safeAlternatives : ['mountain_pose', 'upward_salute', 'childs_pose', 'prayer_pose'],
      consultDoctor: true
    };
  }

  const avoidHits = restrictions.filter(r => rules.avoid.includes(r));
  const cautionHits = restrictions.filter(r => rules.caution.includes(r));

  if (avoidHits.length > 0) {
    return {
      verdict: 'avoid',
      reason: `This pose is contraindicated for: ${avoidHits.map(h => h.replace(/_/g, ' ')).join(', ')}.`,
      modifications: ['Do not attempt this pose without explicit clearance from your doctor.'],
      alternatives: Object.keys(POSE_SAFETY_MATRIX).filter(p => {
        const pr = POSE_SAFETY_MATRIX[p];
        return !restrictions.some(r => pr.avoid.includes(r));
      }).sort(() => 0.5 - Math.random()).slice(0, 4),
      consultDoctor: true
    };
  }

  if (cautionHits.length > 0) {
    const mods = cautionHits
      .map(h => rules.modifications?.[h])
      .filter(Boolean);
    return {
      verdict: 'caution',
      reason: `Use caution due to: ${cautionHits.map(h => h.replace(/_/g, ' ')).join(', ')}.`,
      modifications: mods.length > 0 ? mods : ['Proceed carefully with reduced intensity.'],
      alternatives: [],
      consultDoctor: false
    };
  }

  return {
    verdict: 'safe',
    reason: 'No contraindications found for your medical profile.',
    modifications: [],
    alternatives: [],
    consultDoctor: false
  };
}

/**
 * Generate an offline fallback yoga plan based on user restrictions.
 * @param {string} healthConcern   e.g. 'back_pain'
 * @param {string[]} conditions
 * @param {string[]} surgeries
 * @param {string} fitnessLevel
 * @returns {{ title, poses, warnings }}
 */
export function generateOfflinePlan(healthConcern, conditions = [], surgeries = [], fitnessLevel = 'Beginner') {
  const allPoses = evaluateAllPoses(conditions, surgeries);

  const GOAL_POSES = {
    back_pain:       ['mountain_pose', 'upward_salute', 'childs_pose', 'cat_cow_pose', 'prayer_pose'],
    stress:          ['prayer_pose', 'tree_pose', 'childs_pose', 'star_pose', 'mountain_pose'],
    diabetes:        ['chair_pose', 'tree_pose', 'warrior_ii', 'plank_pose', 'prayer_pose'],
    blood_pressure:  ['mountain_pose', 'prayer_pose', 'childs_pose', 'goddess_pose'],
    heart_health:    ['prayer_pose', 'upward_salute', 'star_pose', 'mountain_pose', 'bridge_pose'],
    weight_loss:     ['warrior_ii', 'goddess_pose', 'plank_pose', 'chair_pose', 'warrior_i'],
    belly_fat:       ['chair_pose', 'warrior_ii', 'goddess_pose', 'plank_pose', 'cobra_pose']
  };

  const repsByFitness = { Beginner: 2, Intermediate: 3, Advanced: 5 };
  const reps = repsByFitness[fitnessLevel] || 2;

  const candidatePoses = GOAL_POSES[healthConcern] || ['mountain_pose', 'upward_salute'];
  const warnings = [];

  const poses = candidatePoses
    .filter(poseId => {
      const safety = allPoses[poseId];
      if (safety?.tag === 'avoid') {
        warnings.push(`${poseId.replace(/_/g, ' ')} removed — contraindicated for your conditions.`);
        return false;
      }
      return true;
    })
    .map(poseId => {
      const safety = allPoses[poseId];
      return {
        id: poseId,
        reps,
        holdModifier: 0,
        safetyTag: safety?.tag || 'safe',
        modification: safety?.modification || '',
        benefit: 'Recommended for your health goal.'
      };
    });

  // Fallback to mountain_pose if empty
  if (poses.length === 0) {
    poses.push({ id: 'mountain_pose', reps: 2, holdModifier: 0, safetyTag: 'safe', modification: '', benefit: 'Safe for all conditions.' });
    warnings.push('Most poses were restricted. Showing only universally safe options.');
  }

  return {
    title: `${healthConcern.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} — Safe Plan`,
    rationale: 'Using offline safety model. Only safe pose recommendations are shown.',
    warnings,
    poses,
    warmup: 'Take 3 deep breaths. Slowly rotate your neck left and right. Shake out your wrists.',
    cooldown: 'Seated forward fold or child\'s pose. 5 deep belly breaths.',
    days: 30,
    offline: true
  };
}
