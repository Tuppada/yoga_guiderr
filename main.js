import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
import { evaluateAllPoses, checkSinglePose, generateOfflinePlan } from "./js/pose-safety.js";

// --- Configuration & Data ---
const poseData = {
  upward_salute: { name: "Upward Salute", img: "upward_salute.png", holdTime: 5, benefit: "Improves posture & digestion." },
  warrior_ii: { name: "Warrior II", img: "warrior_ii.png", holdTime: 5, benefit: "Strengthens legs & core." },
  tree_pose: { name: "Tree Pose", img: "tree_pose.png", holdTime: 5, benefit: "Improves balance & focus." },
  mountain_pose: { name: "Mountain Pose", img: "mountain_pose.png", holdTime: 4, benefit: "Firms the abdomen & buttocks." },
  prayer_pose: { name: "Namaste (Prayer Pose)", img: "prayer_pose.svg", holdTime: 4, benefit: "Centers your posture and calms the mind." },
  goddess_pose: { name: "Goddess Pose", img: "goddess_pose.png", holdTime: 5, benefit: "Tones lower body muscles." },
  chair_pose: { name: "Chair Pose", img: "chair_pose.png", holdTime: 6, benefit: "Strengthens ankles & thighs." },
  star_pose: { name: "Star Pose", img: "star_pose.png", holdTime: 5, benefit: "Expands chest & shoulders." },
  downward_dog: { name: "Downward Dog", img: "downward_dog.png", holdTime: 6, benefit: "Stretches shoulders, hamstrings, and calves." },
  childs_pose: { name: "Child's Pose", img: "childs_pose.png", holdTime: 10, benefit: "Gently stretches the hips, thighs, and ankles." },
  cobra_pose: { name: "Cobra Pose", img: "cobra_pose.png", holdTime: 5, benefit: "Strengthens the spine and stretches the chest." },
  triangle_pose: { name: "Triangle Pose", img: "triangle_pose.png", holdTime: 5, benefit: "Stretches and strengthens the entire body." },
  plank_pose: { name: "Plank Pose", img: "plank_pose.png", holdTime: 8, benefit: "Builds core strength and stability." },
  bridge_pose: { name: "Bridge Pose", img: "bridge_pose.png", holdTime: 6, benefit: "Opens the chest and strengthens the back." },
  warrior_i: { name: "Warrior I", img: "warrior_i.png", holdTime: 5, benefit: "Stretches the front of the body and strengthens the legs." },
  cat_cow_pose: { name: "Cat Cow Pose", img: "cat_cow_pose.png", holdTime: 10, benefit: "Improves spinal flexibility and relieves stress." },
  hand_stand: { name: "Handstand", img: "https://images.unsplash.com/photo-1599447421416-3414500d18a5?auto=format&fit=crop&q=80&w=400", holdTime: 5, benefit: "Builds upper body strength and improves balance." }
};

const plans = {
  back_pain: { title: "Back Pain Relief", poses: [ { id: 'mountain_pose', reps: 3 }, { id: 'upward_salute', reps: 3 }, { id: 'prayer_pose', reps: 2 } ], days: 30 },
  stress: { title: "Stress & Anxiety Relief", poses: [ { id: 'prayer_pose', reps: 3 }, { id: 'tree_pose', reps: 3 }, { id: 'star_pose', reps: 3 } ], days: 21 },
  diabetes: { title: "Diabetes Control Yoga", poses: [ { id: 'chair_pose', reps: 4 }, { id: 'tree_pose', reps: 3 }, { id: 'prayer_pose', reps: 2 } ], days: 45 },
  blood_pressure: { title: "Calm Blood Pressure Flow", poses: [ { id: 'mountain_pose', reps: 4 }, { id: 'prayer_pose', reps: 3 }, { id: 'goddess_pose', reps: 3 } ], days: 30 },
  heart_health: { title: "Heart Health Boosting", poses: [ { id: 'prayer_pose', reps: 4 }, { id: 'upward_salute', reps: 4 }, { id: 'star_pose', reps: 4 } ], days: 40 },
  weight_loss: { title: "Active Weight Loss", poses: [ { id: 'warrior_ii', reps: 5 }, { id: 'goddess_pose', reps: 4 }, { id: 'prayer_pose', reps: 2 } ], days: 60 },
  belly_fat: { title: "Belly Fat Reduction", poses: [ { id: 'chair_pose', reps: 6 }, { id: 'warrior_ii', reps: 4 }, { id: 'prayer_pose', reps: 2 } ], days: 60 }
};

const DEFAULT_PLAN = {
  title: "Starter Wellness Flow",
  rationale: "A balanced fallback routine focused on safety and consistency.",
  warnings: [],
  poses: [
    { id: 'mountain_pose', reps: 2, holdModifier: 0, safetyTag: 'safe', modification: '', benefit: poseData.mountain_pose.benefit },
    { id: 'tree_pose', reps: 2, holdModifier: 0, safetyTag: 'safe', modification: '', benefit: poseData.tree_pose.benefit }
  ],
  warmup: "Take 3 deep breaths and roll your shoulders.",
  cooldown: "Slow your breathing and relax your neck and shoulders.",
  days: 21,
  offline: true
};

let appState = {
  user: null, profile: null, plan: null, planSource: 'offline', planMeta: null, poseLandmarker: null, webcamRunning: false, lastVideoTime: -1,
  aiProvider: 'ollama',
  
  currentPoseIndex: 0, currentReps: 0, totalCompleted: 0, sessionStartTs: 0,
  
  machineState: 'WAITING', debounceStart: null, holdStart: null, relaxPhaseStart: null,
  isPaused: false,
  isVoicePaused: false,
  
  framesEvaluated: 0, framesCorrect: 0, poseAccuracyHistory: [],
  
  holdTimeModifier: 0, lastRiskSpeakTime: 0,
  lastFormTipTs: 0, lastFormIssue: '', moodAdjustment: null, weeklyReport: null,
  customPoseId: null,
  sessions: []
};

// --- DOM Elements ---
const ui = {
  // Navigation Sections
  onboarding: document.getElementById('onboarding-section'),
  dashboard: document.getElementById('dashboard-section'),
  session: document.getElementById('session-section'),
  completion: document.getElementById('completion-section'),
  
  // Overlays
  loading: document.getElementById('loading-overlay'),
  loadingText: document.getElementById('loading-text'),
  loadingDetails: document.getElementById('ai-loading-details'),
  
  // Wizard Form Elements
  form: document.getElementById('user-wizard-form'),
  usernameInput: document.getElementById('username'),
  ageInput: document.getElementById('age'),
  healthInput: document.getElementById('health-problem'),
  moodInput: document.getElementById('initial-mood'),
  
  // Voice Controls
  voiceMedicalBtn: document.getElementById('voice-medical-btn'),
  voiceSurgeryBtn: document.getElementById('voice-surgery-btn'),
  voiceFitnessBtn: document.getElementById('voice-fitness-btn'),
  
  // Dynamic Inputs
  conditionOtherWrap: document.getElementById('condition-other-wrap'),
  conditionOtherInput: document.getElementById('condition-other-input'),
  surgeryOtherWrap: document.getElementById('surgery-other-wrap'),
  surgeryOtherInput: document.getElementById('surgery-other-input'),
  
  // Dashboard Widgets
  dashGreeting: document.getElementById('dash-greeting'),
  yogiLevel: document.getElementById('yogi-level-badge'),
  zenPoints: document.getElementById('dash-zen-points'),
  dashStreak: document.getElementById('dash-streak'),
  dashCalories: document.getElementById('dash-calories'),
  historyContainer: document.getElementById('history-container'),
  leaderboardContainer: document.getElementById('leaderboard-container'),
  healthBadgeStrip: document.getElementById('health-badge-strip'),
  
  // AI Plan Details
  planDetails: document.getElementById('plan-details'),
  aiRationaleBox: document.getElementById('ai-rationale-box'),
  aiMoodAdjustmentBox: document.getElementById('ai-mood-adjustment-box'),
  
  // Configuration
  aiProviderSelect: document.getElementById('ai-provider-select'),
  dashAiProviderSelect: document.getElementById('dash-ai-provider-select'),
  dashMoodSelect: document.getElementById('dash-mood-select'),
  
  // Weekly Report
  weeklyReportCard: document.getElementById('weekly-report-card'),
  weeklyReportMeta: document.getElementById('weekly-report-meta'),
  weeklyReportSummary: document.getElementById('weekly-report-summary'),
  weeklyTotalSessions: document.getElementById('weekly-total-sessions'),
  weeklyTotalMinutes: document.getElementById('weekly-total-minutes'),
  weeklyAvgAccuracy: document.getElementById('weekly-avg-accuracy'),
  weeklyAchievements: document.getElementById('weekly-achievements'),
  weeklyGoals: document.getElementById('weekly-goals'),
  
  // Action Buttons
  startBtn: document.getElementById('start-yoga-btn'),
  calendarBtn: document.getElementById('add-calendar-btn'),
  logoutBtn: document.getElementById('logout-btn'),
  changeGoalBtn: document.getElementById('change-goal-btn'),
  
  // Session Elements
  webcam: document.getElementById('webcam'),
  canvas: document.getElementById('output_canvas'),
  feedbackMsg: document.getElementById('feedback-message'),
  feedbackIcon: document.getElementById('feedback-icon'),
  poseTitle: document.getElementById('current-pose-title'),
  poseCounter: document.getElementById('pose-counter'),
  poseRefImg: document.getElementById('pose-reference-img'),
  instructionTitle: document.getElementById('instruction-title'),
  timerCircle: document.getElementById('timer-circle'),
  instructionTimer: document.getElementById('instruction-timer'),
  repProgressFill: document.getElementById('rep-progress-fill'),
  voiceIndicator: document.getElementById('voice-indicator'),
  sessionStatus: document.getElementById('session-status'),
  pauseResumeBtn: document.getElementById('pause-resume-btn'),
  endSessionBtn: document.getElementById('end-session-btn'),
  returnHomeBtn: document.getElementById('return-home-btn'),
  backToDashBtn: document.getElementById('back-to-dash-btn'),
  
  // Summary
  summaryReps: document.getElementById('summary-reps'),
  summaryAccuracy: document.getElementById('summary-accuracy'),
  summaryPoints: document.getElementById('summary-points'),
  
  // Breathing
  breathingOverlay: document.getElementById('breathing-overlay'),
  breathingText: document.getElementById('breathing-text'),
  
  // Customization & Safety
  riskBadge: document.getElementById('risk-badge'),
  riskIcon: document.getElementById('risk-icon'),
  riskText: document.getElementById('risk-text'),
  riskWarningText: document.getElementById('risk-warning-text'),
  recommendationText: document.getElementById('recommendation-text'),
  openCustomizationBtn: document.getElementById('open-customization-btn'),
  openCustomizationPlanBtn: document.getElementById('open-customization-plan-btn'),
  openCustomizationSessionBtn: document.getElementById('open-customization-session-btn'),
  customizationModal: document.getElementById('customization-modal'),
  closeCustomizationBtn: document.getElementById('close-customization-btn'),
  customPoseInput: document.getElementById('customization-input'),
  customizationInput: document.getElementById('customization-input'),
  checkPoseBtn: document.getElementById('check-pose-btn'),
  customizationSubmitBtn: document.getElementById('customization-submit-btn'),
  poseCheckerResult: document.getElementById('pose-checker-result'),
  customizationResult: document.getElementById('customization-result'),
  poseVerdictBadge: document.getElementById('pose-verdict-badge'),
  customizationVerdictBadge: document.getElementById('customization-verdict-badge'),
  poseVerdictReason: document.getElementById('pose-verdict-reason'),
  customizationVerdictText: document.getElementById('customization-verdict-text'),
  poseAlternativesContainer: document.getElementById('pose-alternatives-container'),
  poseAlternativesList: document.getElementById('pose-alternatives-list'),
  coachSidebar: document.getElementById('ai-coach-sidebar'),
  openCoachBtn: document.getElementById('open-coach-btn'),
  closeCoachBtn: document.getElementById('close-coach-btn'),
  chatHistory: document.getElementById('chat-history'),
  chatInput: document.getElementById('chat-input'),
  chatSendBtn: document.getElementById('chat-send-btn'),
  debriefHeadline: document.getElementById('debrief-headline'),
  debriefSummary: document.getElementById('debrief-summary'),
  debriefTips: document.getElementById('debrief-tips'),
  profileReviewSummary: document.getElementById('profile-review-summary'),
  profileReviewNotes: document.getElementById('profile-review-notes'),
  wizardProgressBar: document.getElementById('wizard-progress-bar')
};

// Re-check elements just in case some IDs were changed in HTML
const verifyUI = () => {
  const critical = ['onboarding', 'usernameInput', 'ageInput', 'healthInput', 'form'];
  const missing = critical.filter(key => !ui[key]);
  if (missing.length) console.warn('[UI] Missing critical elements:', missing);
};
verifyUI();

let canvasCtx = ui.canvas?.getContext('2d');
let drawingUtils = canvasCtx ? new DrawingUtils(canvasCtx) : null;

const safeEl = (el, fn) => { if (el) fn(el); };
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const titleCase = (value) => String(value || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const getPoseImageSrc = (meta) => {
  const placeholder = 'placeholder_pose.svg';
  if (!meta || !meta.img || !String(meta.img).trim()) return placeholder;
  return String(meta.img).trim();
};
const normalizeAiProvider = (value) => {
  const v = String(value || '').toLowerCase().trim();
  return ['ollama', 'openrouter', 'genai'].includes(v) ? v : 'ollama';
};

function setAiProvider(provider, syncUi = true) {
  appState.aiProvider = normalizeAiProvider(provider);
  try { localStorage.setItem('zenai.aiProvider', appState.aiProvider); } catch {}
  if (!syncUi) return;
  if (ui.aiProviderSelect) ui.aiProviderSelect.value = appState.aiProvider;
  if (ui.dashAiProviderSelect) ui.dashAiProviderSelect.value = appState.aiProvider;
}

function normalizeList(value) {
  if (Array.isArray(value)) return value.flatMap(item => String(item).split(/[,;\n]/)).map(item => item.trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/[,;\n]/).map(item => item.trim()).filter(Boolean);
  return [];
}

function toCsv(list) {
  return normalizeList(list).filter(item => item.toLowerCase() !== 'none').join(', ');
}

function getCheckedOptions(name, otherInputEl) {
  const checked = Array.from(document.querySelectorAll(`input[name="${name}"]`)).filter(input => input.checked);
  const values = [];
  checked.forEach((input) => {
    const value = String(input.value || '').trim();
    const lower = value.toLowerCase();
    if (lower === 'none') return;
    if (lower === 'other') {
      const custom = String(otherInputEl?.value || '').trim();
      if (custom) values.push(custom);
      return;
    }
    values.push(value);
  });
  return values;
}

function isOtherChecked(name) {
  return Boolean(document.querySelector(`input[name="${name}"][value="Other"]`)?.checked);
}

function syncOtherInputVisibility(name, wrapEl, inputEl) {
  if (!wrapEl || !inputEl) return;
  const visible = isOtherChecked(name);
  wrapEl.classList.toggle('hidden', !visible);
  if (!visible) inputEl.value = '';
}

function parseHealthSelections() {
  const conditions = getCheckedOptions('condition', ui.conditionOtherInput);
  const surgeries = getCheckedOptions('surgery', ui.surgeryOtherInput);
  return { conditions, surgeries };
}

function getFormProfile() {
  const conditions = getCheckedOptions('condition', ui.conditionOtherInput);
  const surgeries = getCheckedOptions('surgery', ui.surgeryOtherInput);
  return {
    username: ui.usernameInput?.value.trim() || '',
    age: ui.ageInput?.value || '',
    health_concern: ui.healthInput?.value || 'stress',
    medical_history: conditions,
    surgeries,
    fitness_level: document.querySelector('input[name="fitnessLevel"]:checked')?.value || 'Beginner',
    mood: ui.moodInput?.value || ui.dashMoodSelect?.value || 'neutral'
  };
}

function buildProfilePayload(profile) {
  return {
    username: profile.username,
    age: profile.age,
    health_concern: profile.health_concern,
    medical_history: toCsv(profile.medical_history),
    surgeries: toCsv(profile.surgeries),
    fitness_level: profile.fitness_level,
    mood: profile.mood || 'neutral'
  };
}

function setLoading(show, title, details) {
  if (ui.loading) ui.loading.classList.toggle('hidden', !show);
  if (ui.loadingText) ui.loadingText.innerText = title || '';
  if (ui.loadingDetails) ui.loadingDetails.innerText = details || '';
}

function updateWizardProgress(step) {
  if (ui.wizardProgressBar) ui.wizardProgressBar.style.width = `${((step - 1) / 4) * 100}%`;
}

function getCurrentWizardStep() {
  const active = document.querySelector('.wizard-step.active');
  return Number(active?.id?.split('-')?.[1] || 1);
}

function showWizardStep(step) {
  document.querySelectorAll('.wizard-step').forEach((node, index) => {
    node.classList.toggle('active', index + 1 === step);
    node.classList.toggle('hidden', index + 1 !== step);
  });
  updateWizardProgress(step);
}

function renderReviewReadyState() {
  if (!ui.profileReviewSummary || !ui.profileReviewNotes) return;
  const profile = getFormProfile();
  ui.profileReviewSummary.innerHTML = `
    <li>${escapeHtml(profile.username || 'Your name')}, age ${escapeHtml(profile.age || 'n/a')}</li>
    <li>Goal: ${escapeHtml(titleCase(profile.health_concern))}</li>
    <li>Medical history: ${escapeHtml(profile.medical_history.length ? profile.medical_history.join(', ') : 'None')}</li>
    <li>Surgeries: ${escapeHtml(profile.surgeries.length ? profile.surgeries.join(', ') : 'None')}</li>
    <li>Fitness level: ${escapeHtml(profile.fitness_level)}</li>
  `;
  if (ui.profileReviewNotes) ui.profileReviewNotes.innerText = profile.medical_history.length || profile.surgeries.length
    ? 'ZenAI will filter unsafe poses and use modifications where needed.'
    : 'You look ready for a gentle AI plan.';
}

function bindWizardControls() {
  const nextBtns = document.querySelectorAll('.next-step-btn');
  console.log(`[Wizard] Found ${nextBtns.length} next buttons.`);
  
  nextBtns.forEach(btn => btn.addEventListener('click', () => {
    const activeStep = document.querySelector('.wizard-step.active');
    const stepId = activeStep?.id || 'step-1';
    const step = Number(stepId.split('-')[1] || 1);
    
    console.log(`[Wizard] Next clicked on step ${step}.`);
    
    if (step === 1) {
      const username = ui.usernameInput?.value?.trim();
      const age = ui.ageInput?.value;
      const health = ui.healthInput?.value;
      
      if (!username || !age || !health) {
        alert('Please complete Step 1 (Username, Age, and Goal) before proceeding.');
        return;
      }
    }
    
    if (step === 2) {
      if (isOtherChecked('condition') && !String(ui.conditionOtherInput?.value || '').trim()) return alert('Please type your other condition details.');
      if (!getCheckedOptions('condition', ui.conditionOtherInput).length && !document.querySelector('input[name="condition"][value="None"]')?.checked) return alert('Please choose at least one condition or None.');
    }
    
    if (step === 3) {
      if (isOtherChecked('surgery') && !String(ui.surgeryOtherInput?.value || '').trim()) return alert('Please type your other surgery details.');
      if (!getCheckedOptions('surgery', ui.surgeryOtherInput).length && !document.querySelector('input[name="surgery"][value="None"]')?.checked) return alert('Please choose at least one surgery or None.');
    }
    
    const next = Math.min(5, step + 1);
    console.log(`[Wizard] Moving to step ${next}.`);
    if (next === 5) renderReviewReadyState();
    showWizardStep(next);
  }));
  document.querySelectorAll('.prev-step-btn').forEach(btn => btn.addEventListener('click', () => {
    const step = Number(document.querySelector('.wizard-step.active')?.id?.split('-')?.[1] || 1);
    showWizardStep(Math.max(1, step - 1));
  }));
  document.querySelectorAll('input[type="checkbox"][name="condition"], input[type="checkbox"][name="surgery"]').forEach(input => input.addEventListener('change', () => {
    const all = Array.from(document.querySelectorAll(`input[type="checkbox"][name="${input.name}"]`));
    const noneBox = all.find(el => el.value.toLowerCase() === 'none');
    if (!noneBox) return;
    if (input === noneBox && input.checked) all.forEach(el => { if (el !== noneBox) el.checked = false; });
    else if (input.checked) noneBox.checked = false;
    syncOtherInputVisibility('condition', ui.conditionOtherWrap, ui.conditionOtherInput);
    syncOtherInputVisibility('surgery', ui.surgeryOtherWrap, ui.surgeryOtherInput);
    if (getCurrentWizardStep() === 5) renderReviewReadyState();
  }));
  if (ui.conditionOtherInput) ui.conditionOtherInput.addEventListener('input', () => { if (getCurrentWizardStep() === 5) renderReviewReadyState(); });
  if (ui.surgeryOtherInput) ui.surgeryOtherInput.addEventListener('input', () => { if (getCurrentWizardStep() === 5) renderReviewReadyState(); });
  if (ui.dashMoodSelect) ui.dashMoodSelect.addEventListener('change', async () => {
    if (appState.user) {
      appState.user.mood = ui.dashMoodSelect.value;
      if (appState.profile) appState.profile.mood = ui.dashMoodSelect.value;
      await persistProfile().catch(() => {});
      await applyMoodPlan(ui.dashMoodSelect.value);
    }
  });
  const handleProviderChange = async (value) => {
    const next = normalizeAiProvider(value);
    if (next === appState.aiProvider) return;
    setAiProvider(next, true);
    if (appState.profile || appState.user) {
      setLoading(true, 'Switching AI backend...', `Now using ${titleCase(next)} for your yoga intelligence.`);
      try {
        await refreshPlan(true);
        await applyMoodPlan((appState.profile?.mood || appState.user?.mood || 'neutral'));
      } finally {
        setLoading(false);
      }
    }
  };
  if (ui.aiProviderSelect) ui.aiProviderSelect.addEventListener('change', () => handleProviderChange(ui.aiProviderSelect.value));
  if (ui.dashAiProviderSelect) ui.dashAiProviderSelect.addEventListener('change', () => handleProviderChange(ui.dashAiProviderSelect.value));
  syncOtherInputVisibility('condition', ui.conditionOtherWrap, ui.conditionOtherInput);
  syncOtherInputVisibility('surgery', ui.surgeryOtherWrap, ui.surgeryOtherInput);
  updateWizardProgress(1);
}

function applyMedicalVoiceSelections(transcript) {
  const normalized = String(transcript || '').toLowerCase();
  const mapping = [
    { value: 'Diabetes', keys: ['diabetes', 'sugar'] },
    { value: 'Hypertension', keys: ['hypertension', 'high blood pressure', 'blood pressure'] },
    { value: 'Arthritis', keys: ['arthritis', 'joint pain'] },
    { value: 'Heart Disease', keys: ['heart disease', 'cardiac', 'heart condition'] },
    { value: 'Osteoporosis', keys: ['osteoporosis', 'bone weakness'] },
    { value: 'Asthma', keys: ['asthma', 'breathing issue'] },
    { value: 'Pregnancy', keys: ['pregnancy', 'pregnant'] },
    { value: 'Vertigo', keys: ['vertigo', 'dizziness'] }
  ];
  const noConditions = /\bnone\b|\bno condition\b|\bno major\b/.test(normalized);
  const allConditionBoxes = Array.from(document.querySelectorAll('input[name="condition"]'));
  if (!allConditionBoxes.length) return;
  allConditionBoxes.forEach(box => { box.checked = false; });
  if (noConditions) {
    const noneBox = allConditionBoxes.find(box => box.value.toLowerCase() === 'none');
    if (noneBox) noneBox.checked = true;
    syncOtherInputVisibility('condition', ui.conditionOtherWrap, ui.conditionOtherInput);
    return;
  }
  let matched = 0;
  mapping.forEach(entry => {
    if (entry.keys.some(key => normalized.includes(key.toLowerCase()))) {
      const box = allConditionBoxes.find(node => node.value === entry.value);
      if (box) {
        box.checked = true;
        matched++;
      }
    }
  });
  if (!matched) {
    const noneBox = allConditionBoxes.find(box => box.value.toLowerCase() === 'none');
    if (noneBox) noneBox.checked = true;
  }
  syncOtherInputVisibility('condition', ui.conditionOtherWrap, ui.conditionOtherInput);
}

function applySurgeryVoiceSelections(transcript) {
  const normalized = String(transcript || '').toLowerCase();
  const allSurgeryBoxes = Array.from(document.querySelectorAll('input[name="surgery"]'));
  if (!allSurgeryBoxes.length) return;
  allSurgeryBoxes.forEach(box => { box.checked = false; });

  const mapping = [
    { value: 'Knee Surgery', keys: ['knee surgery', 'knee replacement', 'knee'] },
    { value: 'Hip Replacement', keys: ['hip replacement', 'hip'] },
    { value: 'Back Surgery', keys: ['back surgery', 'spine surgery', 'spine', 'back'] },
    { value: 'Shoulder Surgery', keys: ['shoulder surgery', 'shoulder'] },
    { value: 'Abdominal Surgery', keys: ['abdominal surgery', 'abdominal', 'belly'] }
  ];

  let matched = 0;
  mapping.forEach(entry => {
    if (entry.keys.some(key => normalized.includes(key))) {
      const box = allSurgeryBoxes.find(node => node.value === entry.value);
      if (box) { box.checked = true; matched++; }
    }
  });

  const otherBox = allSurgeryBoxes.find(box => box.value === 'Other');
  const wantsOther = /\bother\b/.test(normalized) || (!matched && /\b(surgery|operation|procedure|replacement)\b/.test(normalized));
  if (wantsOther && otherBox) {
    otherBox.checked = true;
    if (ui.surgeryOtherInput) {
      const cleaned = normalized.replace(/\b(other|surgery|operation|procedure|replacement)\b/g, '').trim();
      ui.surgeryOtherInput.value = cleaned || transcript;
    }
    matched++;
  }

  if (!matched) {
    const noneBox = allSurgeryBoxes.find(box => box.value.toLowerCase() === 'none');
    if (noneBox) noneBox.checked = true;
  }
  syncOtherInputVisibility('surgery', ui.surgeryOtherWrap, ui.surgeryOtherInput);
}

function applyFitnessVoiceSelections(transcript) {
  const normalized = String(transcript || '').toLowerCase();
  let target = 'Beginner';
  if (/\badvanced\b|\bexpert\b|\bhard\b|\bstrong\b|\bchallenge\b/.test(normalized)) target = 'Advanced';
  else if (/\bintermediate\b|\bmedium\b|\bregular\b|\bsteady\b|\bmoderate\b/.test(normalized)) target = 'Intermediate';
  else if (/\bbeginner\b|\beasy\b|\blight\b|\bgentle\b/.test(normalized)) target = 'Beginner';

  const radio = document.querySelector(`input[name="fitnessLevel"][value="${target}"]`);
  if (radio) radio.checked = true;
}

function bindVoiceWizardSpeechControls() {
  const bindSpeechButton = (button, callback) => {
    if (!button) return;
    button.addEventListener('click', () => {
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionAPI) {
        alert('Voice intake is not supported in this browser.');
        return;
      }
      const recog = new SpeechRecognitionAPI();
      recog.lang = 'en-US';
      recog.interimResults = false;
      recog.continuous = false;
      const originalText = button.innerText;
      button.disabled = true;
      button.innerText = 'Listening...';
      recog.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        callback(transcript);
        if (getCurrentWizardStep() === 5) renderReviewReadyState();
      };
      recog.onerror = () => {};
      recog.onend = () => {
        button.disabled = false;
        button.innerText = originalText || 'Speak';
      };
      recog.start();
    });
  };

  bindSpeechButton(ui.voiceMedicalBtn, applyMedicalVoiceSelections);
  bindSpeechButton(ui.voiceSurgeryBtn, applySurgeryVoiceSelections);
  bindSpeechButton(ui.voiceFitnessBtn, applyFitnessVoiceSelections);
}

function safePlan(plan) {
  const base = plan && Array.isArray(plan.poses) ? plan : DEFAULT_PLAN;
  const allSafety = evaluateAllPoses(appState.profile?.medical_history || [], appState.profile?.surgeries || []);
  const poses = base.poses
    .filter(pose => pose && poseData[pose.id])
    .map(pose => ({
      id: pose.id,
      reps: clamp(Number(pose.reps) || 2, 1, 8),
      holdModifier: Number(pose.holdModifier) || 0,
      safetyTag: pose.safetyTag || allSafety[pose.id]?.tag || 'safe',
      modification: pose.modification || allSafety[pose.id]?.modification || '',
      benefit: pose.benefit || poseData[pose.id].benefit
    }));
  return { title: base.title || DEFAULT_PLAN.title, rationale: base.rationale || DEFAULT_PLAN.rationale, warnings: Array.isArray(base.warnings) ? base.warnings : [], poses: poses.length ? poses : DEFAULT_PLAN.poses, warmup: base.warmup || DEFAULT_PLAN.warmup, cooldown: base.cooldown || DEFAULT_PLAN.cooldown, days: base.days || DEFAULT_PLAN.days, offline: Boolean(base.offline) };
}

function renderHealthBadges(profile, plan) {
  if (!ui.healthBadgeStrip) return;
  const badges = [
    titleCase(profile.health_concern || 'goal'),
    profile.fitness_level || 'Beginner',
    `${(profile.medical_history || []).length} conditions`,
    `${(profile.surgeries || []).length} surgeries`,
    plan.offline ? 'Local fallback' : `${titleCase(appState.aiProvider)} protected`
  ];
  ui.healthBadgeStrip.innerHTML = badges.map((badge, index) => `<span class="health-badge ${index === 0 ? 'primary' : index === 1 ? 'success' : 'warning'}">${escapeHtml(badge)}</span>`).join('');
}

function renderPoseCards(plan) {
  if (!ui.planDetails) return;
  ui.planDetails.innerHTML = '';
  plan.poses.forEach((pose, index) => {
    const meta = poseData[pose.id] || { name: titleCase(pose.id), img: '', benefit: '' };
    const imgSrc = getPoseImageSrc(meta);
    const tag = pose.safetyTag === 'avoid' ? 'danger' : pose.safetyTag === 'caution' || pose.safetyTag === 'modified' ? 'warning' : 'success';
    const label = tag === 'danger' ? 'Avoid' : tag === 'warning' ? 'Caution' : 'Safe for you';
    const item = document.createElement('div');
    item.className = `detailed-pose-card ${tag}`;
    item.innerHTML = `
      <div class="pose-card-top"><span class="pose-index">${index + 1}</span><span class="safety-pill ${tag}">${label}</span></div>
      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(meta.name)}" onerror="this.onerror=null;this.src='placeholder_pose.svg';">
      <h4>${escapeHtml(meta.name)}</h4>
      <p class="benefit">${escapeHtml(pose.benefit || meta.benefit || '')}</p>
      <p class="pose-modification">${escapeHtml(pose.modification || '')}</p>
      <span class="reps-tag">${escapeHtml(pose.reps)} reps | ${escapeHtml((meta.holdTime || 0) + (pose.holdModifier || 0))}s hold</span>
    `;
    ui.planDetails.appendChild(item);
  });
}

function renderRadarChart() {
  const canvas = document.getElementById('wellness-radar-chart');
  if (!canvas || typeof Chart === 'undefined' || !appState.plan) return;
  const profile = appState.profile || appState.user || {};
  const ids = appState.plan.poses.map(p => p.id);
  const getCount = set => ids.filter(id => set.includes(id)).length;
  const safeCount = ids.filter(id => safePlan(appState.plan).poses.find(p => p.id === id)).length;
  const data = [getCount(['upward_salute', 'star_pose', 'warrior_ii']) * 10 + 50, getCount(['warrior_ii', 'chair_pose', 'goddess_pose', 'star_pose']) * 12 + 40, getCount(['tree_pose', 'mountain_pose', 'star_pose']) * 12 + 45, getCount(['mountain_pose', 'upward_salute']) * 10 + 55, safeCount * 6 + 60];
  if (window.wellnessRadarChart) window.wellnessRadarChart.destroy();
  const sessions = appState.sessions || [];
  const avgAcc = sessions.length > 0 ? sessions.reduce((a, s) => a + (s.avg_accuracy || 0), 0) / sessions.length : 0;
  const totalPoints = appState.user?.zen_points || 0;
  const historyFactor = clamp(sessions.length * 2, 0, 15);
  const accuracyFactor = clamp(avgAcc / 5, 0, 10);
  const levelFactor = clamp(totalPoints / 200, 0, 15);

  const finalData = data.map(val => clamp(val + historyFactor + accuracyFactor + levelFactor, 0, 100));

  window.wellnessRadarChart = new Chart(canvas.getContext('2d'), {
    type: 'radar',
    data: { labels: ['Flexibility', 'Strength', 'Balance', 'Breathwork', 'Recovery'], datasets: [{ label: 'Personal Wellness Matrix', data: finalData, borderColor: '#b065f0', backgroundColor: 'rgba(176,101,240,.18)', fill: true, pointBackgroundColor: '#2ee6a6' }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100, grid: { color: 'rgba(255,255,255,.1)' }, angleLines: { color: 'rgba(255,255,255,.1)' }, ticks: { display: false }, pointLabels: { color: '#b6bdd4', font: { family: 'Outfit', size: 11, weight: '600' } } } }, plugins: { legend: { display: false } } }
  });
}

function renderDashboardPlan() {
  if (!appState.plan) return;
  const profile = appState.profile || appState.user || {};
  setAiProvider(appState.aiProvider, true);
  if (ui.dashGreeting) ui.dashGreeting.innerText = `Welcome, ${profile.username || 'yogi'}!`;
  if (ui.dashMoodSelect && profile.mood) ui.dashMoodSelect.value = profile.mood;
  if (ui.yogiLevel) ui.yogiLevel.innerText = profile.level || profile.fitness_level || 'Beginner';
  if (ui.zenPoints) ui.zenPoints.innerText = `${profile.zen_points || 0} ✨`;
  if (ui.dashStreak) ui.dashStreak.innerText = `${profile.streak_days || 0}`;
  if (ui.dashCalories) ui.dashCalories.innerText = `${Math.max(0, Math.round((appState.user?.total_minutes || 0) || 0))} mins`;
  
  const modelName = escapeHtml(appState.planMeta?.model || 'offline');
  const modelInfo = `Model: ${modelName}`;

  if (ui.aiRationaleBox) ui.aiRationaleBox.innerHTML = `<strong>${escapeHtml(appState.plan.title)}</strong><p>${escapeHtml(appState.plan.rationale || (appState.plan.offline ? 'Offline safety plan active.' : 'Lightweight AI model generated this routine.'))}</p><p class="text-muted">${modelInfo}</p>${appState.plan.warnings?.length ? `<ul>${appState.plan.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}`;
  updateMoodAdjustmentUI(appState.moodAdjustment);
  renderHealthBadges(profile, appState.plan);
  renderPoseCards(appState.plan);
  renderRadarChart();
}

function updateMoodAdjustmentUI(adjustment) {
  if (!ui.aiMoodAdjustmentBox) return;
  if (!adjustment) {
    const mood = appState.profile?.mood || appState.user?.mood;
    ui.aiMoodAdjustmentBox.classList.toggle('hidden', !mood);
    ui.aiMoodAdjustmentBox.innerText = mood ? `Current mood: ${titleCase(mood)}` : '';
    return;
  }
  const mood = appState.profile?.mood || appState.user?.mood || 'neutral';
  const lines = [
    `Mood aware plan: ${titleCase(mood)}`,
    adjustment.moodAcknowledgement || 'Plan adjusted for your current mood.',
    adjustment.specialInstructions || adjustment.affirmation || ''
  ].filter(Boolean);
  ui.aiMoodAdjustmentBox.classList.remove('hidden');
  ui.aiMoodAdjustmentBox.innerHTML = lines.map(line => `<p>${escapeHtml(line)}</p>`).join('');
}

async function applyMoodPlan(mood) {
  if (!appState.plan) return null;
  const normalizedMood = String(mood || appState.profile?.mood || appState.user?.mood || 'neutral').toLowerCase();
  try {
    const res = await fetch('/api/ai/mood-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userProfile: buildProfilePayload(appState.profile || appState.user || {}),
        mood: normalizedMood,
        currentPoses: appState.plan.poses || [],
        aiProvider: appState.aiProvider
      })
    });
    if (!res.ok) throw new Error('Mood plan request failed');
    const payload = await res.json();
    const adjustment = payload.adjustment || {};
    appState.moodAdjustment = adjustment;
    appState.plan = safePlan({ ...appState.plan, poses: adjustment.adjustedPoses || appState.plan.poses });
    updateMoodAdjustmentUI(adjustment);
    renderDashboardPlan();
    return adjustment;
  } catch {
    appState.moodAdjustment = null;
    updateMoodAdjustmentUI(null);
    return null;
  }
}

function renderWeeklyReport(report) {
  if (!ui.weeklyReportCard) return;
  if (!report) {
    ui.weeklyReportCard.classList.add('hidden');
    return;
  }
  ui.weeklyReportCard.classList.remove('hidden');
  if (ui.weeklyReportMeta) ui.weeklyReportMeta.innerText = `Trend: ${titleCase(report.weeklyTrend || 'stable')}`;
  if (ui.weeklyReportSummary) ui.weeklyReportSummary.innerText = report.weekSummary || 'Keep practicing for richer weekly insights.';
  if (ui.weeklyTotalSessions) ui.weeklyTotalSessions.innerText = `${report.totalSessions || 0} sessions`;
  if (ui.weeklyTotalMinutes) ui.weeklyTotalMinutes.innerText = `${report.totalMinutes || 0} mins`;
  if (ui.weeklyAvgAccuracy) ui.weeklyAvgAccuracy.innerText = `${report.avgAccuracy || 0}% avg form`;
  if (ui.weeklyAchievements) {
    ui.weeklyAchievements.innerHTML = '';
    (report.achievements || []).slice(0, 3).forEach(item => {
      const li = document.createElement('li');
      li.innerText = item;
      ui.weeklyAchievements.appendChild(li);
    });
  }
  if (ui.weeklyGoals) {
    ui.weeklyGoals.innerHTML = '';
    (report.nextWeekGoals || []).slice(0, 3).forEach(item => {
      const li = document.createElement('li');
      li.innerText = item;
      ui.weeklyGoals.appendChild(li);
    });
  }
}

async function refreshWeeklyReport(sessions = []) {
  if (!appState.user) return null;
  const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
  const weeklySessions = sessions.filter(session => {
    const ts = new Date(session.completed_at || 0).getTime();
    return Number.isFinite(ts) && ts >= sevenDaysAgo;
  });
  if (!weeklySessions.length) {
    renderWeeklyReport(null);
    return null;
  }
  try {
    const res = await fetch('/api/ai/weekly-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userProfile: buildProfilePayload(appState.profile || appState.user || {}), sessions: weeklySessions, aiProvider: appState.aiProvider })
    });
    if (!res.ok) throw new Error('Weekly report unavailable');
    const payload = await res.json();
    appState.weeklyReport = payload.report || null;
    renderWeeklyReport(appState.weeklyReport);
    return appState.weeklyReport;
  } catch {
    renderWeeklyReport(null);
    return null;
  }
}

async function requestLiveFormTip(poseId, issue) {
  const now = performance.now();
  const normalizedIssue = String(issue || '').trim();
  if (!normalizedIssue) return;
  if ((now - appState.lastFormTipTs) < 4000) return;
  appState.lastFormTipTs = now;
  appState.lastFormIssue = normalizedIssue;
  try {
    const res = await fetch('/api/ai/form-tip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        poseName: titleCase(String(poseId || '').replace(/_/g, ' ')),
        issue: normalizedIssue,
        userProfile: buildProfilePayload(appState.profile || appState.user || {}),
        aiProvider: appState.aiProvider
      })
    });
    if (!res.ok) throw new Error('form-tip failed');
    const payload = await res.json();
    if (ui.recommendationText && payload.tip) ui.recommendationText.innerText = payload.tip;
  } catch {
    // keep existing local coaching fallback
  }
}

async function persistProfile() {
  if (!appState.profile) return null;
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildProfilePayload(appState.profile))
    });
    if (!res.ok) throw new Error('Profile save failed');
    const user = await res.json();
    appState.user = user;
    appState.profile = {
      username: user.username,
      age: user.age,
      health_concern: user.health_concern,
      medical_history: normalizeList(user.medical_history),
      surgeries: normalizeList(user.surgeries),
      fitness_level: user.fitness_level || appState.profile.fitness_level || 'Beginner',
      mood: user.mood || appState.profile.mood || 'neutral'
    };
    return user;
  } catch {
    const fallback = {
      id: appState.user?.id || 1,
      username: appState.profile.username,
      age: Number(appState.profile.age) || 18,
      health_concern: appState.profile.health_concern,
      medical_history: toCsv(appState.profile.medical_history),
      surgeries: toCsv(appState.profile.surgeries),
      fitness_level: appState.profile.fitness_level || 'Beginner',
      mood: appState.profile.mood || 'neutral',
      zen_points: appState.user?.zen_points || 0,
      level: appState.user?.level || appState.profile.fitness_level || 'Beginner',
      streak_days: appState.user?.streak_days || 0
    };
    appState.user = fallback;
    appState.profile = {
      username: fallback.username,
      age: fallback.age,
      health_concern: fallback.health_concern,
      medical_history: normalizeList(fallback.medical_history),
      surgeries: normalizeList(fallback.surgeries),
      fitness_level: fallback.fitness_level,
      mood: fallback.mood
    };
    return fallback;
  }
}

async function refreshPlan(silent = false) {
  if (!appState.profile && !appState.user) return null;
  if (!silent) setLoading(true, 'Generating your safe AI plan...', `${titleCase(appState.aiProvider)} backend is filtering your poses based on your profile.`);
  try {
    const payload = await (async () => {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userProfile: buildProfilePayload(appState.profile || appState.user || {}), aiProvider: appState.aiProvider })
      });
      if (!res.ok) throw new Error('AI plan request failed');
      return await res.json();
    })();
    appState.planSource = payload.offline ? 'offline' : 'ai';
    appState.planMeta = { model: payload.model || 'unknown', provider: payload.provider || appState.aiProvider, offline: Boolean(payload.offline) };
    appState.plan = safePlan(payload.plan);
  } catch {
    appState.planSource = 'offline';
    appState.planMeta = { model: 'offline', offline: true };
    appState.plan = safePlan(generateOfflinePlan(appState.profile?.health_concern || appState.user?.health_concern || 'stress', appState.profile?.medical_history || [], appState.profile?.surgeries || [], appState.profile?.fitness_level || 'Beginner'));
  }
  renderDashboardPlan();
  if (!silent) setLoading(false);
  return appState.plan;
}

function buildOfflineDebrief(metrics) {
  return {
    headline: `Great job, ${appState.user?.username || 'yogi'}!`,
    performanceSummary: `You completed ${appState.totalCompleted} reps with ${metrics.avgAccuracy}% average form accuracy.`,
    strengths: ['Consistency', 'Commitment to practice'],
    improvements: ['Keep breathing steadily through transitions'],
    nextSessionTips: ['Warm up before starting', 'Stay relaxed in the shoulders', 'Hydrate after practice']
  };
}

function serializeDebrief(debrief) {
  return [debrief?.headline, debrief?.performanceSummary, `Strengths: ${(debrief?.strengths || []).join('; ')}`, `Improvements: ${(debrief?.improvements || []).join('; ')}`, `Tips: ${(debrief?.nextSessionTips || []).join('; ')}`].filter(Boolean).join('\n');
}

async function requestSessionDebrief(metrics) {
  const sessionData = { planTitle: appState.plan?.title || 'ZenAI Plan', durationSeconds: metrics.durationSeconds, avgAccuracy: metrics.avgAccuracy, totalReps: appState.totalCompleted, moodBefore: appState.user?.mood || 'neutral' };
  try {
    const res = await fetch('/api/ai/session-debrief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userProfile: buildProfilePayload(appState.profile || appState.user || {}), sessionData, aiProvider: appState.aiProvider })
    });
    if (!res.ok) throw new Error('debrief failed');
    const payload = await res.json();
    return payload.debrief || buildOfflineDebrief(metrics);
  } catch {
    return buildOfflineDebrief(metrics);
  }
}

async function saveSession(metrics, debrief) {
  try {
    const response = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: appState.user.id,
        plan_id: appState.plan?.title || appState.profile?.health_concern || 'zenai',
        plan_title: appState.plan?.title || '',
        duration_seconds: metrics.durationSeconds,
        avg_accuracy: metrics.avgAccuracy,
        total_reps: appState.totalCompleted,
        mood_before: appState.user?.mood || 'neutral',
        ai_debrief: serializeDebrief(debrief)
      })
    });
    if (!response.ok) throw new Error('session save failed');
    return await response.json();
  } catch (err) {
    console.warn('Session save failed:', err);
    return null;
  }
}

function renderDebriefUI(metrics, debrief, saveResult) {
  if (ui.summaryReps) ui.summaryReps.innerText = appState.totalCompleted;
  if (ui.summaryAccuracy) ui.summaryAccuracy.innerText = `${metrics.avgAccuracy}%`;
  if (ui.summaryPoints) ui.summaryPoints.innerText = saveResult?.success ? `+${saveResult.pointsEarned} ✨` : 'Offline Mode';
  if (ui.debriefHeadline) ui.debriefHeadline.innerText = debrief.headline || 'Great session!';
  if (ui.debriefSummary) ui.debriefSummary.innerText = debrief.performanceSummary || '';
  if (ui.debriefTips) {
    ui.debriefTips.innerHTML = '';
    (debrief.nextSessionTips || []).slice(0, 3).forEach((tip) => {
      const li = document.createElement('li');
      li.innerText = tip;
      ui.debriefTips.appendChild(li);
    });
  }
}

function renderSessionChart() {
  const ctx = document.getElementById('analytics-chart');
  if (!ctx || typeof Chart === 'undefined') return;
  const labels = (appState.plan?.poses || []).map(p => {
    if (appState.planSource === 'custom' && appState.customPoseName && p.id === appState.customPoseId) {
      return getPoseDisplayLabel(p.id, appState.customPoseName);
    }
    return poseData[p.id]?.name || titleCase(p.id);
  });
  let data = appState.poseAccuracyHistory.length ? [...appState.poseAccuracyHistory] : [0];
  let chartLabels = data.map((_, idx) => labels[idx] || `Pose ${idx + 1}`);
  if (data.length === 1) {
    data = [data[0], data[0]];
    chartLabels = [chartLabels[0] || 'Pose 1', ''];
  }
  if (window.myChartInstance) window.myChartInstance.destroy();
  window.myChartInstance = new Chart(ctx.getContext('2d'), {
    type: 'line',
    data: {
      labels: chartLabels,
      datasets: [{
        label: 'Form Accuracy (%)',
        data,
        borderColor: '#7ee0c9',
        backgroundColor: 'rgba(126, 224, 201, 0.2)',
        borderWidth: 3,
        tension: 0.35,
        fill: true,
        pointRadius: 6,
        pointHoverRadius: 8,
        spanGaps: true,
        cubicInterpolationMode: 'monotone'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 14, right: 10, bottom: 10, left: 10 } },
      plugins: {
        legend: { labels: { color: '#fff' } },
        tooltip: { enabled: true, backgroundColor: '#1d1f2b', titleColor: '#fff', bodyColor: '#fff' }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { color: '#c5c6c7', stepSize: 20 },
          grid: { color: 'rgba(255,255,255,0.08)' }
        },
        x: {
          ticks: { color: '#c5c6c7' },
          grid: { color: 'rgba(255,255,255,0.08)' }
        }
      }
    }
  });
}

function renderPoseVerdict(poseName, verdict) {
  const tag = verdict.verdict || verdict.tag || 'caution';
  const tone = tag === 'safe' ? 'success' : tag === 'avoid' ? 'danger' : 'warning';
  const label = tag === 'safe' ? 'Safe' : tag === 'avoid' ? 'Avoid' : 'Caution';
  if (ui.poseVerdictBadge) { ui.poseVerdictBadge.className = `badge verdict-badge ${tone}`; ui.poseVerdictBadge.innerText = `${label} for ${poseName}`; }
  if (ui.poseVerdictReason) ui.poseVerdictReason.innerText = verdict.reason || verdict.modification || 'No verdict returned.';
  if (ui.poseAlternativesList) {
    ui.poseAlternativesList.innerHTML = '';
    (verdict.alternatives || []).slice(0, 4).forEach(item => {
      const li = document.createElement('li');
      li.innerText = titleCase(item);
      ui.poseAlternativesList.appendChild(li);
    });
    if (ui.poseAlternativesContainer) ui.poseAlternativesContainer.classList.toggle('hidden', !(verdict.alternatives || []).length);
  }
}

async function handleCustomPoseCheck() {
  const poseName = ui.customPoseInput?.value.trim();
  if (!poseName) return alert('Enter a pose name first.');
  const profile = buildProfilePayload(appState.profile || appState.user || getFormProfile());
  const mappedPoseId = getPoseIdFromName(poseName);
  if (ui.poseCheckerResult) ui.poseCheckerResult.classList.remove('hidden');
  if (ui.poseVerdictBadge) { ui.poseVerdictBadge.innerText = 'Thinking...'; ui.poseVerdictBadge.className = 'badge verdict-badge'; }
  if (ui.poseVerdictReason) ui.poseVerdictReason.innerText = 'Checking against your health profile...';
  if (ui.poseAlternativesContainer) ui.poseAlternativesContainer.classList.add('hidden');

  if (mappedPoseId) {
    renderPoseVerdict(poseName, checkSinglePose(mappedPoseId, profile.medical_history, profile.surgeries));
    return;
  }

  try {
    const res = await fetch('/api/ai/check-pose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ poseName, userProfile: profile, aiProvider: appState.aiProvider })
    });
    if (!res.ok) throw new Error('AI unavailable');
    const payload = await res.json();
    renderPoseVerdict(poseName, payload.check || payload);
  } catch {
    renderPoseVerdict(poseName, checkSinglePose(poseName, profile.medical_history, profile.surgeries));
  }
}

const CUSTOM_POSE_ALIASES = {
  'namaste': 'prayer_pose',
  'prayer': 'prayer_pose',
  'prayer pose': 'prayer_pose',
  'anjali mudra': 'prayer_pose',
  'tadasana': 'mountain_pose',
  'mountain pose': 'mountain_pose',
  'mountain': 'mountain_pose',
  'vrksasana': 'tree_pose',
  'vrkshasana': 'tree_pose',
  'vrikshasana': 'tree_pose',
  'tree pose': 'tree_pose',
  'tree': 'tree_pose',
  'utkatasana': 'chair_pose',
  'chair pose': 'chair_pose',
  'chair': 'chair_pose',
  'goddess pose': 'goddess_pose',
  'goddess': 'goddess_pose',
  'warrior 2': 'warrior_ii',
  'warrior ii': 'warrior_ii',
  'warrior two': 'warrior_ii',
  'virabhadrasana ii': 'warrior_ii',
  'virabhadrasana 2': 'warrior_ii',
  'virabhadrasana 2nd': 'warrior_ii',
  'upward salute': 'upward_salute',
  'urdhva hastasana': 'upward_salute',
  'upward': 'upward_salute',
  'star pose': 'star_pose',
  'star': 'star_pose',
  'warrior': 'warrior_ii',
  'handstand': 'hand_stand',
  'hand stand': 'hand_stand',
  'downward dog': 'downward_dog',
  'downward facing dog': 'downward_dog',
  'downwarddog': 'downward_dog',
  'childs pose': 'childs_pose',
  "child's pose": 'childs_pose',
  'child pose': 'childs_pose',
  'childs': 'childs_pose',
  'cobra pose': 'cobra_pose',
  'cobra': 'cobra_pose',
  'triangle pose': 'triangle_pose',
  'triangle': 'triangle_pose',
  'plank pose': 'plank_pose',
  'plank': 'plank_pose',
  'bridge pose': 'bridge_pose',
  'bridge': 'bridge_pose',
  'warrior 1': 'warrior_i',
  'warrior i': 'warrior_i',
  'cat cow': 'cat_cow_pose',
  'cat cow pose': 'cat_cow_pose',
  'catcow': 'cat_cow_pose',
  'catcow pose': 'cat_cow_pose',
  'cat-cow': 'cat_cow_pose',
  'cat-cow pose': 'cat_cow_pose',
  'cat cows': 'cat_cow_pose',
  'cat cows pose': 'cat_cow_pose'
};

function getPoseIdFromName(text) {
  if (!text) return null;
  const normalizedText = String(text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const synonyms = [normalizedText, normalizedText.replace(/\b(asana|pose)\b/g, '').trim()].filter(Boolean);

  for (const candidate of synonyms) {
    for (const [alias, poseId] of Object.entries(CUSTOM_POSE_ALIASES)) {
      if (candidate.includes(alias)) return poseId;
    }
    for (const poseId of Object.keys(poseData)) {
      if (candidate.includes(poseId.replace(/_/g, ' '))) return poseId;
    }
  }

  return null;
}

function updateCustomizationSubmitButton(disabled) {
  if (!ui.customizationSubmitBtn) return;
  ui.customizationSubmitBtn.disabled = disabled;
  ui.customizationSubmitBtn.classList.toggle('disabled', disabled);
  if (disabled) ui.customizationSubmitBtn.setAttribute('aria-disabled', 'true');
  else ui.customizationSubmitBtn.removeAttribute('aria-disabled');
}

function getPoseDisplayLabel(poseId, customName) {
  const meta = poseData[poseId];
  const displayName = meta ? meta.name : titleCase(poseId);
  const aliasLabel = customName && !displayName.toLowerCase().includes(customName.toLowerCase()) ? ` (${titleCase(customName)})` : '';
  return `${displayName}${aliasLabel}`;
}

function createCustomPosePlan(poseId, verdict, customName) {
  const pose = poseData[poseId] || {};
  const displayName = customName || titleCase(poseId);
  return {
    title: `Custom Pose Tracking — ${displayName}`,
    rationale: 'Monitoring your selected pose with safety-aware guidance from your medical history.',
    warnings: verdict.verdict === 'avoid' ? [`${displayName} is not recommended for your profile.`] : [],
    poses: [
      {
        id: poseId,
        reps: 1,
        holdModifier: 0,
        safetyTag: verdict.verdict === 'safe' ? 'safe' : 'caution',
        modification: (verdict.modifications || []).join(' '),
        benefit: pose.benefit || 'Custom selected pose.'
      }
    ],
    warmup: 'Take a few deep breaths and loosen your joints before attempting the custom pose.',
    cooldown: 'Exit slowly and relax with deep breathing after completing the pose.',
    days: 1,
    offline: true
  };
}

function setCustomPosePlan(poseId, verdict, customName) {
  appState.plan = createCustomPosePlan(poseId, verdict, customName);
  appState.planSource = 'custom';
  appState.customPoseId = poseId;
  appState.customPoseName = customName;
  appState.planMeta = { model: 'offline' };
  renderDashboardPlan();
  if (ui.session && !ui.session.classList.contains('hidden')) {
    appState.currentPoseIndex = 0;
    appState.currentReps = 0;
    loadSessionPoseData();
  }
}

function parseSseTokens(text) {
  return text.split(/\r?\n/).map(line => line.trim()).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).filter(Boolean);
}

async function getSessionHistorySummary() {
  const sessions = appState.sessions || [];
  if (!sessions.length) return 'No previous sessions available for reference.';
  const avg = Math.round(sessions.reduce((acc, s) => acc + (Number(s.avg_accuracy) || 0), 0) / sessions.length);
  const last = sessions[sessions.length - 1];
  return `You have ${sessions.length} prior sessions with ${avg}% average accuracy. Your last session was ${last.avg_accuracy || 0}% accurate and ${Math.round((last.duration_seconds || 0) / 60)} minute(s) long.`;
}

async function streamCoachReply(message, placeholder) {
  const profile = buildProfilePayload(appState.profile || appState.user || getFormProfile());
  const historySummary = await getSessionHistorySummary();
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, userProfile: profile, sessionContext: `Plan: ${appState.plan?.title || 'unknown'} | Mood: ${appState.user?.mood || 'neutral'}`, historySummary, aiProvider: appState.aiProvider })
  });
  if (!response.ok) throw new Error('chat unavailable');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('stream unavailable');
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || '';
    for (const part of parts) {
      for (const tokenLine of parseSseTokens(part)) {
        try {
          const payload = JSON.parse(tokenLine);
          if (payload.error) throw new Error(payload.error);
          if (payload.token && placeholder) placeholder.innerText += payload.token;
          if (payload.done) return;
        } catch {
          if (placeholder) placeholder.innerText += tokenLine;
        }
      }
    }
  }
}

function buildHistoryAdvice() {
  const sessions = appState.sessions || [];
  if (!sessions.length) return 'I don\'t have enough history yet to make a confident recommendation. Please continue carefully and stop if you feel any discomfort.';
  const avg = Math.round(sessions.reduce((acc, s) => acc + (Number(s.avg_accuracy) || 0), 0) / sessions.length);
  if (avg < 65) {
    return `Your previous sessions show only ${avg}% average form accuracy. For a custom pose, I recommend stopping if you don\'t feel stable and reviewing your form before continuing.`;
  }
  return `Your history shows ${avg}% average accuracy. If you feel safe, continue slowly, but stop immediately if anything hurts or feels unstable.`;
}

function fallbackCoachReply(message, profile = null) {
  const lower = String(message || '').toLowerCase();
  if (!profile) profile = buildProfilePayload(appState.profile || appState.user || getFormProfile());
  const poseId = getPoseIdFromName(lower);
  const restrictions = [...(profile.medical_history || []), ...(profile.surgeries || [])].filter(Boolean);

  const askToContinue = /should i (continue|go on|proceed)|can i (continue|proceed|try)|continue|proceed|go on|try/.test(lower);
  if (poseId && askToContinue) {
    const verdict = checkSinglePose(poseId, profile.medical_history, profile.surgeries);
    if (verdict.verdict === 'safe') return `Yes, you can continue with ${titleCase(poseId)}. No contraindications were found in your medical history.`;
    if (verdict.verdict === 'caution') return `Proceed with caution for ${titleCase(poseId)}. ${verdict.reason} ${verdict.modifications?.join(' ') || ''}`.trim();
    if (verdict.verdict === 'avoid') {
      return `No, do not continue with ${titleCase(poseId)}. ${verdict.reason}`;
    }
  }

  if (poseId && /custom pose|own pose|my own pose|do it myself|should i/.test(lower)) {
    const verdict = checkSinglePose(poseId, profile.medical_history, profile.surgeries);
    if (verdict.verdict === 'safe') return `Yes, ${titleCase(poseId)} is safe for your profile. Continue with awareness of your form.`;
    if (verdict.verdict === 'caution') return `Caution: ${titleCase(poseId)} may require modifications. ${verdict.modifications?.join(' ') || verdict.reason}`;
    if (verdict.verdict === 'avoid') {
      return `No, avoid ${titleCase(poseId)} for now. ${verdict.reason}`;
    }
  }

  if (askToContinue) {
    if (restrictions.length === 0) {
      return 'Yes, continue only if you feel stable and pain-free; no medical restrictions were found in your profile.';
    }
    return `Your medical profile includes ${restrictions.join(', ')}. If you feel unsure, stop and select a safer pose or consult your doctor before continuing.`;
  }

  if (/stop|pause|quit/.test(lower) && !/continue/.test(lower)) return 'Yes, stop if you feel any pain or uncertainty. Your safety is the priority.';
  if (lower.includes('knee')) return 'Keep the bend shallow and avoid locking your knees.';
  if (lower.includes('pain')) return 'Stop if pain appears. Gentle movement is better than forcing the pose.';
  if (lower.includes('breathe')) return 'Slow your breath and let the exhale be slightly longer than the inhale.';
  if (lower.includes('modif')) return 'Use a wall, reduce depth, and keep movements smaller today.';
  return 'Listen to your body, keep the pace steady, and choose the safest version of the pose.';
}

async function handleChatSend(message) {
  const text = String(message || ui.chatInput?.value || '').trim();
  if (!text) return;
  if (ui.chatInput) ui.chatInput.value = '';
  if (ui.chatHistory) {
    const userMsg = document.createElement('div');
    userMsg.className = 'chat-msg user-msg';
    userMsg.innerText = text;
    ui.chatHistory.appendChild(userMsg);
  }
  const aiMsg = document.createElement('div');
  aiMsg.className = 'chat-msg ai-msg';
  aiMsg.innerText = 'Thinking...';
  if (ui.chatHistory) {
    ui.chatHistory.appendChild(aiMsg);
    ui.chatHistory.scrollTop = ui.chatHistory.scrollHeight;
  }
  try { await streamCoachReply(text, aiMsg); }
  catch { aiMsg.innerText = fallbackCoachReply(text, buildProfilePayload(appState.profile || appState.user || getFormProfile())); }
}

function bindPoseCheckerUI() {
  if (ui.openCustomizationBtn) ui.openCustomizationBtn.addEventListener('click', () => showCustomizationModal(true));
  if (ui.openCustomizationPlanBtn) ui.openCustomizationPlanBtn.addEventListener('click', () => showCustomizationModal(true));
  if (ui.openCustomizationSessionBtn) ui.openCustomizationSessionBtn.addEventListener('click', () => showCustomizationModal(true));
  if (ui.closeCustomizationBtn) ui.closeCustomizationBtn.addEventListener('click', () => showCustomizationModal(false));
  if (ui.checkPoseBtn) ui.checkPoseBtn.addEventListener('click', handleCustomPoseCheck);
  if (ui.customPoseInput) ui.customPoseInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); handleCustomPoseCheck(); } });
  if (ui.customizationSubmitBtn) ui.customizationSubmitBtn.addEventListener('click', handleCustomizationSubmit);
  if (ui.customizationInput) {
    ui.customizationInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); handleCustomizationSubmit(); } });
    ui.customizationInput.addEventListener('input', () => updateCustomizationSubmitButton(false));
  }
  if (ui.customizationModal) ui.customizationModal.addEventListener('click', (event) => { if (event.target === ui.customizationModal) showCustomizationModal(false); });
}

function bindCoachUI() {
  if (ui.openCoachBtn) ui.openCoachBtn.addEventListener('click', () => showCoachSidebar(true));
  if (ui.closeCoachBtn) ui.closeCoachBtn.addEventListener('click', () => showCoachSidebar(false));
  if (ui.chatSendBtn) ui.chatSendBtn.addEventListener('click', () => handleChatSend());
  if (ui.chatInput) ui.chatInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); handleChatSend(); } });
  document.querySelectorAll('.chat-chip').forEach(btn => btn.addEventListener('click', () => handleChatSend(btn.innerText)));
}

function showCoachSidebar(open) {
  if (!ui.coachSidebar) return;
  ui.coachSidebar.classList.toggle('hidden', !open);
  if (open && ui.chatInput) ui.chatInput.focus();
}

function showCustomizationModal(open) {
  if (!ui.customizationModal) return;
  ui.customizationModal.classList.toggle('hidden', !open);
  if (open && ui.customizationInput) {
    ui.customizationInput.focus();
    ui.customizationInput.value = '';
    updateCustomizationSubmitButton(false);
  }
  if (ui.customizationResult) ui.customizationResult.classList.toggle('hidden', !open);
  if (ui.poseCheckerResult) ui.poseCheckerResult.classList.toggle('hidden', !open);
  if (!open) {
    if (ui.customizationVerdictBadge) ui.customizationVerdictBadge.innerText = 'ZenAI Advice';
    if (ui.customizationVerdictText) ui.customizationVerdictText.innerText = '';
    if (ui.poseVerdictBadge) ui.poseVerdictBadge.innerText = 'Pending';
    if (ui.poseVerdictReason) ui.poseVerdictReason.innerText = '';
    if (ui.poseAlternativesContainer) ui.poseAlternativesContainer.classList.add('hidden');
    updateCustomizationSubmitButton(false);
  }
}

async function handleCustomizationSubmit() {
  const request = String(ui.customizationInput?.value || '').trim();
  if (!request) return;
  if (ui.customizationResult) ui.customizationResult.classList.remove('hidden');
  if (ui.customizationVerdictBadge) ui.customizationVerdictBadge.innerText = 'Customizing';
  if (ui.customizationVerdictText) ui.customizationVerdictText.innerText = 'ZenAI is preparing your customized guidance...';

  const profile = buildProfilePayload(appState.profile || appState.user || getFormProfile());
  const poseId = getPoseIdFromName(request);
  if (poseId) {
    const verdict = checkSinglePose(poseId, profile.medical_history, profile.surgeries);
    const safeText = verdict.verdict === 'safe' ? 'Proceed' : verdict.verdict === 'caution' ? 'Proceed with caution' : 'Do not proceed';
    if (ui.customizationVerdictBadge) {
      ui.customizationVerdictBadge.innerText = safeText;
      ui.customizationVerdictBadge.className = `badge verdict-badge ${verdict.verdict === 'safe' ? 'success' : verdict.verdict === 'caution' ? 'warning' : 'danger'}`;
    }

    const displayName = getPoseDisplayLabel(poseId, request);
    if (verdict.verdict === 'avoid') {
      if (ui.customizationVerdictText) {
        ui.customizationVerdictText.className = 'verdict-reason danger';
        ui.customizationVerdictText.innerText = `No — ${displayName} is not recommended given your medical history. ${verdict.reason} ${verdict.modifications?.join(' ')} ${verdict.consultDoctor ? 'Consult a medical professional before trying this pose.' : ''}`.trim();
      }
      updateCustomizationSubmitButton(true);
      return;
    }

    setCustomPosePlan(poseId, verdict, request);
    if (ui.customizationVerdictText) {
      ui.customizationVerdictText.className = 'verdict-reason';
      ui.customizationVerdictText.innerText = `${safeText} to attempt ${displayName}. ${verdict.reason}${verdict.modifications?.length ? ' Modifications: ' + verdict.modifications.join(' ') : ''} ${ui.session && !ui.session.classList.contains('hidden') ? 'Pose tracking has been updated for your current session.' : 'Your custom pose is ready. Start the session to begin tracking.'}`.trim();
    }
    updateCustomizationSubmitButton(false);

    if (verdict.verdict !== 'avoid') {
      showSection('session');
      loadSessionPoseData();
      if (!appState.webcamRunning) await startCamera();
    }
    return;
  }

  try {
    await streamCoachReply(`Please customize my yoga session with this request: ${request}`, ui.customizationVerdictText);
    if (ui.customizationVerdictBadge) ui.customizationVerdictBadge.innerText = 'ZenAI Advice';
  } catch (err) {
    if (ui.customizationVerdictBadge) ui.customizationVerdictBadge.innerText = 'Offline Mode';
    if (ui.customizationVerdictText) ui.customizationVerdictText.innerText = 'ZenAI is operating in offline safety mode. I can still check specific pose names from our library or provide general wellness advice based on your profile.';
  }
}

// --- Audio & Voice & Recognition Engine ---
let audioCtx = null;
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(type) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    
    if (type === 'correct') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.start(); osc.stop(audioCtx.currentTime + 0.5);
    } else if (type === 'rep') {
      osc.type = 'triangle'; osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); 
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.15); 
      gain.gain.setValueAtTime(0.4, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
      osc.start(); osc.stop(audioCtx.currentTime + 0.6);
    } else if (type === 'error') {
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime); gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start(); osc.stop(audioCtx.currentTime + 0.3);
    }
  } catch(e) { }
}

const synth = window.speechSynthesis;
let lastSpoken = "";
function speakInstruction(text) {
  if (!text || synth.speaking || text === lastSpoken) return;
  lastSpoken = text;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.0; utterance.pitch = 1.1; 
  utterance.onend = () => { lastSpoken = ""; };
  synth.speak(utterance);
}

function togglePause() {
  appState.isPaused = !appState.isPaused;
  if(appState.isPaused) {
      if(ui.sessionStatus) { ui.sessionStatus.innerText = "⏸ PAUSED"; ui.sessionStatus.style.color = "orange"; }
      if(ui.pauseResumeBtn) ui.pauseResumeBtn.innerText = "▶ Resume Workout";
      speakInstruction("Session paused.");
  } else {
      if(ui.sessionStatus) { ui.sessionStatus.innerText = "🟢 Active"; ui.sessionStatus.style.color = "#fff"; }
      if(ui.pauseResumeBtn) ui.pauseResumeBtn.innerText = "⏸ Pause Workout";
      speakInstruction("Session resumed.");
  }
}
if (ui.pauseResumeBtn) ui.pauseResumeBtn.addEventListener('click', togglePause);

let recognition = null;
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onresult = (event) => {
    let transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
    if (transcript.includes("zen") || transcript.includes("ai")) {
      if (transcript.includes("pause")) {
         if(!appState.isPaused) togglePause();
      } else if (transcript.includes("resume") || transcript.includes("start")) {
         if(appState.isPaused) togglePause();
      } else if (transcript.includes("skip")) {
         speakInstruction("Skipping pose.");
         advancePoseSequence();
      }
    }
  };
}

// --- HUMAN COACHING SYSTEM ---
const coachingMessages = {
  positive: [
    "Perfect! That's the way 🔥",
    "Great form, keep it up! 💪",
    "Nice! You've got this 👍",
    "Excellent alignment! 🌟",
    "You're doing amazing! ✨",
    "Beautiful posture! Keep steady 🧘",
    "Fantastic effort! 👏",
    "This looks great, hold it! 💯",
    "You're crushing it! 🎯",
    "Stunning form! Keep breathing 🌬️"
  ],
  correction: [
    "Adjust your arm a little higher please",
    "Straighten up just a bit more",
    "Try lifting your chest a touch",
    "Lower your arms slightly",
    "Bring your feet a bit wider",
    "Relax your shoulders a little",
    "Shift your weight forward a touch",
    "Bend your knees just a bit more",
    "Align your spine straighter",
    "Move your stance a little wider",
    "Tighten your core gently",
    "Turn slightly to the left",
    "Turn slightly to the right"
  ],
  warning: [
    "Slowing down to avoid strain",
    "Be careful with that position",
    "Ease off a bit, protect your joints",
    "That's getting risky, back off gently",
    "Your form is shifting, reset slowly",
    "Stop pushing, take a break",
    "This might hurt your back, adjust",
    "Protect your knees, ease up",
    "Your neck is straining, relax it",
    "Breathe and reset your position"
  ]
};

let lastCoachSpeak = 0;
let lastCoachMessage = "";

function getRandomMessage(category) {
  const messages = coachingMessages[category] || coachingMessages.correction;
  return messages[Math.floor(Math.random() * messages.length)];
}

function speakCoaching(type, force = false) {
  const now = performance.now();
  const timeSinceLastSpeak = now - lastCoachSpeak;
  
  // Only speak once every 3 seconds, unless forced
  if (!force && timeSinceLastSpeak < 3000) return;
  
  const message = getRandomMessage(type);
  if (message === lastCoachMessage && !force) return; // Don't repeat same message
  
  lastCoachSpeak = now;
  lastCoachMessage = message;
  speakInstruction(message);
}

// --- Initialization ---
async function initMediaPipe() {
  if (ui.loading) ui.loading.classList.remove('hidden');
  try {
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.12/wasm");
    appState.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task", delegate: "GPU" },
      runningMode: "VIDEO", numPoses: 1
    });
  } catch (err) { console.error("Failed to load MediaPipe:", err); } 
  finally { if (ui.loading) ui.loading.classList.add('hidden'); }
}
initMediaPipe();
setAiProvider((() => { try { return localStorage.getItem('zenai.aiProvider'); } catch { return null; } })() || 'ollama', true);
bindWizardControls();
bindVoiceWizardSpeechControls();
bindCoachUI();
bindPoseCheckerUI();
showWizardStep(1);
if (ui.form) ui.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const profile = getFormProfile();
  appState.profile = profile;
  setAiProvider(ui.aiProviderSelect?.value || appState.aiProvider, true);
  setLoading(true, 'Creating your health profile...', 'Saving your intake and preparing a personalized plan.');
  try {
    const user = await persistProfile();
    if (!user) throw new Error('Profile save failed');
    appState.profile = {
      username: user.username,
      age: user.age,
      health_concern: user.health_concern,
      medical_history: normalizeList(user.medical_history),
      surgeries: normalizeList(user.surgeries),
      fitness_level: user.fitness_level || profile.fitness_level,
      mood: user.mood || profile.mood
    };
    await refreshPlan(true);
    await applyMoodPlan(appState.profile.mood || 'neutral');
    const sessions = await fetchHistory(user.id);
    await refreshWeeklyReport(sessions || []);
    showSection('dashboard');
  } catch (err) {
    console.error('Caught error in profile submit handler:', err);
    alert('Profile setup failed! ' + (err.message || err));
  } finally {
    setLoading(false);
  }
});

// --- Network & Leaderboard ---
async function fetchLeaderboard() {
  try {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) throw new Error('leaderboard unavailable');
    const data = await res.json();
    ui.leaderboardContainer.innerHTML = '';
    data.forEach((user, index) => {
      let icon = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '👤';
      ui.leaderboardContainer.innerHTML += `
        <div class="leader-item">
          <div><span class="leader-rank">${icon} ${index + 1}</span><strong>${user.username}</strong></div>
          <div style="color: var(--primary); font-weight:800;">${user.zen_points} \u2728</div>
        </div>
      `;
    });
  } catch (err) { if (ui.leaderboardContainer) ui.leaderboardContainer.innerHTML = '<p class="text-muted">Leaderboard unavailable right now.</p>'; }
}
fetchLeaderboard(); // Run on startup

async function fetchHistory(userId) {
  try {
    const res = await fetch(`/api/sessions/${userId}`);
    if (!res.ok) throw new Error("history unavailable");
    const rows = await res.json();
    appState.sessions = rows;
    ui.historyContainer.innerHTML = '';
    
    let totalSeconds = rows.reduce((acc, r) => acc + (Number(r.duration_seconds) || 0), 0);
    const totalMins = Math.round(totalSeconds / 60);
    if (appState.user) appState.user.total_minutes = totalMins;
    if (ui.dashCalories) ui.dashCalories.innerText = `${totalMins} mins`;

    if(rows.length === 0) {
      ui.historyContainer.innerHTML = '<p class="text-muted">No history yet. Start your first session!</p>';
      return [];
    }
    rows.forEach(r => {
      const d = r.completed_at ? new Date(r.completed_at).toLocaleDateString() : 'Recently';
      ui.historyContainer.innerHTML += `
        <div class="history-item">
           <div><strong>${(r.plan_title || r.plan_id || '').replace(/_/g,' ').toUpperCase()}</strong><br><small>${d} | ${Math.round((r.duration_seconds || 0)/60)} mins</small></div>
           <div style="color:var(--success); font-weight:bold;">${r.avg_accuracy}% Form</div>
        </div>
      `;
    });
    return rows;
  } catch (err) {
    if (ui.historyContainer) ui.historyContainer.innerHTML = '<p class="text-muted">History unavailable offline.</p>';
    return [];
  }
}

// --- Navigation ---
function showSection(sectionId) {
  if (ui.onboarding) ui.onboarding.classList.add('hidden'); if (ui.dashboard) ui.dashboard.classList.add('hidden');
  if (ui.session) ui.session.classList.add('hidden'); if (ui.completion) ui.completion.classList.add('hidden');
  if (ui[sectionId]) ui[sectionId].classList.remove('hidden');
}

if (ui.logoutBtn) {
  ui.logoutBtn.addEventListener('click', () => {
    appState.user = null;
    appState.profile = null;
    appState.plan = null;
    fetchLeaderboard();
    showSection('onboarding');
    showWizardStep(1);
  });
}

if (ui.changeGoalBtn) {
  ui.changeGoalBtn.addEventListener('click', () => {
    if (appState.user) {
      if (ui.usernameInput) ui.usernameInput.value = appState.user.username || '';
      if (ui.ageInput) ui.ageInput.value = appState.user.age || '';
      if (ui.healthInput) ui.healthInput.value = appState.user.health_concern || 'stress';
      if (ui.moodInput) ui.moodInput.value = appState.user.mood || 'neutral';
      showSection('onboarding');
      showWizardStep(1);
    }
  });
}

if (ui.calendarBtn) {
  ui.calendarBtn.addEventListener('click', () => {
    const plan = appState.plan;
    if (!plan || !appState.user) return;
    const seq = plan.poses.map(p => `${poseData[p.id].name} (${p.reps} reps)`).join('\\n- ');
    const icsData = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:ZenAI Yoga - ${plan.title}\nDESCRIPTION:Your AI-generated routine:\\n- ${seq}\nDTSTART:20260403T090000Z\nDTEND:20260403T093000Z\nEND:VEVENT\nEND:VCALENDAR`;
    const blob = new Blob([icsData], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); 
    a.download = `${appState.user.username}_yoga_plan.ics`; a.click();
  });
}

function generateDashboard() {
  renderDashboardPlan();
}

// --- Session Logic ---
if (ui.startBtn) {
  ui.startBtn.addEventListener('click', async () => {
    if (!appState.poseLandmarker) { alert("AI is loading."); return; }
    if (!appState.plan) { alert("Your AI plan is not ready yet."); return; }
    initAudio(); 
    if(recognition) { try { recognition.start(); if(ui.voiceIndicator) ui.voiceIndicator.style.display = 'block'; } catch(e){} }

    appState.currentPoseIndex = 0; appState.currentReps = 0; appState.totalCompleted = 0;
    appState.poseAccuracyHistory = [];
    appState.sessionStartTs = performance.now();
    appState.isPaused = false;
    appState.holdTimeModifier = 0; appState.lastRiskSpeakTime = 0;
    appState.lastFormTipTs = 0; appState.lastFormIssue = '';
    if(ui.recommendationText) ui.recommendationText.innerText = "Analyzing performance...";
    
    if(ui.sessionStatus) { ui.sessionStatus.innerText = "🟢 Active"; ui.sessionStatus.style.color = "#fff"; }
    
    showSection('session');
    loadSessionPoseData();
    await startCamera();
  });
}

if (ui.endSessionBtn) {
  ui.endSessionBtn.addEventListener('click', () => {
     recordAccuracy();
     endSessionLogic();
  });
}

if (ui.backToDashBtn) {
  ui.backToDashBtn.addEventListener('click', () => {
    stopCamera();
    appState.machineState = 'WAITING';
    showSection('dashboard');
  });
}

if (ui.returnHomeBtn) {
  ui.returnHomeBtn.addEventListener('click', async () => {
    synth.cancel();
    const sessions = await fetchHistory(appState.user.id);
    await refreshWeeklyReport(sessions || []);
    fetchLeaderboard();
    renderDashboardPlan();
    showSection('dashboard');
  });
}

function loadSessionPoseData() {
  appState.currentReps = 0; appState.framesEvaluated = 0; appState.framesCorrect = 0;
  
  const planPose = appState.plan.poses[appState.currentPoseIndex];
  const meta = poseData[planPose.id];
  const displayName = getPoseDisplayLabel(planPose.id, appState.customPoseName || meta.name);
  if (ui.poseTitle) ui.poseTitle.innerText = displayName;
  if (ui.poseRefImg) {
    ui.poseRefImg.src = getPoseImageSrc(meta);
    ui.poseRefImg.onerror = () => { ui.poseRefImg.onerror = null; ui.poseRefImg.src = 'placeholder_pose.svg'; };
  }
  
  appState.machineState = 'WAITING'; appState.debounceStart = null;
  appState.holdStart = null; appState.relaxPhaseStart = null; appState.isPaused = false;
  
  updateSessionHeaders();
  if (ui.timerCircle) ui.timerCircle.style.display = 'none';
  setInstruction("Get into position");
  speakInstruction(`Let's start ${displayName}. Get into position.`);
}

function updateSessionHeaders() {
  const planPose = appState.plan.poses[appState.currentPoseIndex];
  if (ui.poseCounter) ui.poseCounter.innerText = `Reps: ${appState.currentReps}/${planPose.reps}`;
  if (ui.repProgressFill) ui.repProgressFill.style.width = ((appState.currentReps / planPose.reps) * 100) + "%";
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } });
    ui.webcam.srcObject = stream;
    ui.webcam.onloadeddata = () => { ui.webcam.play(); appState.webcamRunning = true; window.requestAnimationFrame(predictWebcam); };
  } catch (err) { alert("Camera access is required."); }
}

function stopCamera() {
  appState.webcamRunning = false;
  if (ui.webcam.srcObject) { ui.webcam.srcObject.getTracks().forEach(track => track.stop()); }
  synth.cancel(); if(recognition) recognition.stop();
}

function recordAccuracy() {
  let acc = appState.framesEvaluated > 0 ? Math.round((appState.framesCorrect / appState.framesEvaluated) * 100) : 0;
  appState.poseAccuracyHistory.push(acc);
}

async function endSessionLogic() {
  stopCamera();
  const avgAcc = appState.poseAccuracyHistory.length > 0 ? Math.round(appState.poseAccuracyHistory.reduce((a,b)=>a+b, 0) / appState.poseAccuracyHistory.length) : 0;
  const durSec = Math.round((performance.now() - appState.sessionStartTs)/1000);
  const metrics = { avgAccuracy: avgAcc, durationSeconds: durSec };
  const debrief = await requestSessionDebrief(metrics);
  showSection('completion');
  renderDebriefUI(metrics, debrief, null);
  renderSessionChart();
  try {
    const result = await saveSession(metrics, debrief);
    if(result && result.success) {
       ui.summaryPoints.innerText = `+${result.pointsEarned} \u2728`;
       appState.user.zen_points = result.newTotal;
       appState.user.level = result.level;
       if (ui.dashGreeting) ui.dashGreeting.innerText = `Welcome, ${appState.user.username}!`;
       if (ui.yogiLevel) ui.yogiLevel.innerText = appState.user.level;
       if (ui.zenPoints) ui.zenPoints.innerText = `${appState.user.zen_points} \u2728`;
       renderDebriefUI(metrics, debrief, result);
    }
  } catch(e) { console.log('Points save failed'); ui.summaryPoints.innerText = "Offline Mode"; }
}

function renderChart() {
  renderSessionChart();
}

// --- Pranayama (Breathing) Intermission ---
function triggerBreathingIntermission(callback) {
   ui.breathingOverlay.classList.remove('hidden');
   appState.isPaused = true;
   
   let cycles = 0;
   speakInstruction("Time for Pranayama. Deep breathing. Inhale.");
   ui.breathingText.innerText = "Inhale...";
   
   let interval = setInterval(() => {
      cycles++;
      if (cycles > 4) { // 2 full breaths (10s each approx in css animation sync theoretically)
         clearInterval(interval);
         ui.breathingOverlay.classList.add('hidden');
         appState.isPaused = false;
         callback();
      } else if (cycles % 2 === 0) {
         speakInstruction("Inhale slowly.");
         ui.breathingText.innerText = "Inhale...";
      } else {
         speakInstruction("And exhale.");
         ui.breathingText.innerText = "Exhale...";
      }
   }, 4500); // Trigger every 4.5s
}

// --- Video Loop ---
async function predictWebcam() {
  if (!appState.webcamRunning) return;

  ui.canvas.style.width = ui.webcam.clientWidth + "px"; ui.canvas.height = ui.webcam.videoHeight;
  ui.canvas.style.height = ui.webcam.clientHeight + "px"; ui.canvas.width = ui.webcam.videoWidth;

  if (appState.poseLandmarker && ui.webcam.currentTime !== appState.lastVideoTime) {
    appState.lastVideoTime = ui.webcam.currentTime;
    try {
      const results = appState.poseLandmarker.detectForVideo(ui.webcam, performance.now());
      canvasCtx.clearRect(0, 0, ui.canvas.width, ui.canvas.height);

      if (results.landmarks && results.landmarks.length > 0) {
        if (typeof PoseLandmarker !== 'undefined' && PoseLandmarker.POSE_CONNECTIONS) drawingUtils.drawConnectors(results.landmarks[0], PoseLandmarker.POSE_CONNECTIONS, { color: "rgba(176,101,240,0.8)", lineWidth: 4 });
        drawingUtils.drawLandmarks(results.landmarks[0], { radius: 3, color: "#fff", lineWidth: 2 });
        processPoseLogic(results.landmarks[0]);
      } else { processPoseLogic(null); }
    } catch (e) { console.error("Detection error:", e); }
  }
  if (appState.webcamRunning) window.requestAnimationFrame(predictWebcam);
}

function calculateAngle(a, b, c) {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs(radians * 180.0 / Math.PI); return angle > 180.0 ? 360 - angle : angle;
}

function calculateRiskScore(kneeAngle, backAngle, armAngle) {
  let riskPoints = 0;
  let warnings = [];
  if (kneeAngle < 70) { riskPoints += 30; warnings.push("Knee strain risk detected"); }
  if (backAngle < 160) { riskPoints += 30; warnings.push("Keep your back straight"); }
  if (armAngle < 150) { riskPoints += 20; warnings.push("Arm strain risk detected"); }
  return { riskPoints, warnings };
}

function countVisibleLandmarks(landmarks, threshold = 0.35) {
  if (!Array.isArray(landmarks)) return 0;
  return landmarks.reduce((count, lm) => {
    if (!lm || typeof lm.visibility !== 'number') return count;
    return count + (lm.visibility >= threshold ? 1 : 0);
  }, 0);
}

function advancePoseSequence() {
  recordAccuracy();
  
  let successRate = appState.framesEvaluated > 0 ? (appState.framesCorrect / appState.framesEvaluated) : 0;
  
  const transitionMessages = {
    excellent: ["Fantastic! You nailed that! \uD83D\uDD25", "Perfect execution! \uD83D\uDCAF", "Amazing form! Great job! \uD83D\uDC4F"],
    good: ["Nice work! You're doing great \uD83D\uDCAA", "Good job! Keep it up! \uD83D\uDC4D", "Excellent effort! \uD83C\uDF1F"],
    needsWork: ["Good try! Let's work on that next time \uD83D\uDC9A", "You got this, just keep practicing \uD83D\uDCAA", "Nice effort! Let's try again \uD83D\uDCC8"]
  };
  
  let transitionMsg = "";
  if(successRate > 0.80) { 
    appState.holdTimeModifier += 5; 
    ui.recommendationText.innerText = "Increase difficulty \uD83D\uDD25";
    transitionMsg = transitionMessages.excellent[Math.floor(Math.random() * transitionMessages.excellent.length)];
  } else if(successRate < 0.50) { 
    appState.holdTimeModifier -= 5; 
    ui.recommendationText.innerText = "Let's go easier today \uD83D\uDC9A";
    transitionMsg = transitionMessages.needsWork[Math.floor(Math.random() * transitionMessages.needsWork.length)];
  } else { 
    ui.recommendationText.innerText = "Perfect pace, keep it up!";
    transitionMsg = transitionMessages.good[Math.floor(Math.random() * transitionMessages.good.length)];
  }

  appState.machineState = 'TRANSITIONING';
  if (ui.timerCircle) ui.timerCircle.style.display = 'none';
  appState.currentPoseIndex++;
  
  if (appState.currentPoseIndex >= appState.plan.poses.length) {
    setInstruction("All Poses Completed! \uD83C\uDF89"); 
    speakInstruction("Congratulations! You've completed this session. Fantastic work!");
    setTimeout(endSessionLogic, 3000);
  } else {
    setInstruction("Great work! Get ready for the next pose..."); 
    speakInstruction(transitionMsg + " Next pose coming up...");
    
    // Halfway intermission
    if (appState.currentPoseIndex === Math.floor(appState.plan.poses.length / 2)) {
      setTimeout(() => { triggerBreathingIntermission(loadSessionPoseData); }, 1500);
    } else {
      setTimeout(loadSessionPoseData, 3000);
    }
  }
}

// --- Mega AI Engine (Expanded) ---
function processPoseLogic(landmarks) {
  if (appState.machineState === 'TRANSITIONING' || appState.isPaused) {
      if(appState.isPaused && appState.machineState !== 'TRANSITIONING') setFeedback("\u23F8\uFE0F", "Session Paused via Controls", "warning");
      if(ui.riskBadge) ui.riskBadge.classList.add('hidden');
      return;
  }
  
  if (!landmarks) {
    setFeedback("\u274C", "No body detected. Stand in frame.", "error");
    if(ui.riskBadge) ui.riskBadge.classList.add('hidden');
    if (appState.machineState === 'HOLDING') {
      appState.machineState = 'WAITING'; appState.debounceStart = null;
      ui.timerCircle.classList.remove('active'); playTone('error'); setInstruction("Posture lost!");
    }
    return;
  }

  const planPose = appState.plan.poses[appState.currentPoseIndex];
  const reqTime = Math.max(1, poseData[planPose.id].holdTime + appState.holdTimeModifier);
  
  const lS = landmarks[11], lE = landmarks[13], lW = landmarks[15];
  const rS = landmarks[12], rE = landmarks[14], rW = landmarks[16];
  const lAngle = calculateAngle(lS, lE, lW), rAngle = calculateAngle(rS, rE, rW);
  const lH = landmarks[23], rH = landmarks[24];
  const lK = landmarks[25], rK = landmarks[26];
  const lA = landmarks[27], rA = landmarks[28];

  const isVisible = (lm) => lm && typeof lm.y === 'number' && lm.y <= 1.0 && ((typeof lm.visibility === 'number' && lm.visibility > 0.3) || typeof lm.visibility === 'undefined');
  const lLegVisible = isVisible(lH) && isVisible(lK);
  const rLegVisible = isVisible(rH) && isVisible(rK);
  const lArmVisible = isVisible(lW) && isVisible(lS) && isVisible(lE);
  const rArmVisible = isVisible(rW) && isVisible(rS) && isVisible(rE);
  const legsVisible = lLegVisible || rLegVisible;
  const armsVisible = lArmVisible && rArmVisible;
  const bodyVisibleCount = countVisibleLandmarks(landmarks, 0.35);

  const lLegAngle = lLegVisible ? calculateAngle(lH, lK, lA) : 180;
  const rLegAngle = rLegVisible ? calculateAngle(rH, rK, rA) : 180;

  // Injury Prevention System
  const lBackAngle = lLegVisible ? calculateAngle(landmarks[11], landmarks[23], landmarks[25]) : 180;
  const rBackAngle = rLegVisible ? calculateAngle(landmarks[12], landmarks[24], landmarks[26]) : 180;
  const backAngle = Math.min(lBackAngle, rBackAngle);
  const kneeAngle = legsVisible ? Math.min(lLegAngle, rLegAngle) : 180;
  const armAngle = Math.min(lAngle, rAngle);
  
  const riskResult = calculateRiskScore(kneeAngle, backAngle, armAngle);
  const nowTime = performance.now();
  
  if (riskResult.riskPoints <= 30) {
     if (ui.riskBadge) { ui.riskBadge.className = 'risk-badge'; ui.riskBadge.classList.remove('hidden'); }
     if (ui.riskIcon) ui.riskIcon.innerText = '\uD83D\uDFE2'; 
     if (ui.riskText) ui.riskText.innerText = 'SAFE';
     if (ui.riskWarningText) ui.riskWarningText.innerText = '';
  } else if (riskResult.riskPoints <= 60) {
     if (ui.riskBadge) { ui.riskBadge.className = 'risk-badge warning'; ui.riskBadge.classList.remove('hidden'); }
     if (ui.riskIcon) ui.riskIcon.innerText = '\uD83D\uDFE1'; 
     if (ui.riskText) ui.riskText.innerText = 'WARNING';
     if (ui.riskWarningText) ui.riskWarningText.innerText = riskResult.warnings.join(" | ");
  } else {
     if (ui.riskBadge) { ui.riskBadge.className = 'risk-badge danger'; ui.riskBadge.classList.remove('hidden'); }
     if (ui.riskIcon) ui.riskIcon.innerText = '\uD83D\uDD34'; 
     if (ui.riskText) ui.riskText.innerText = 'HIGH RISK';
     if (ui.riskWarningText) ui.riskWarningText.innerText = riskResult.warnings.join(" | ");
     
     if (nowTime - appState.lastRiskSpeakTime > 3000) {
        speakInstruction("Warning, " + riskResult.warnings[0]);
        appState.lastRiskSpeakTime = nowTime;
     }
  }

  if (bodyVisibleCount < 16) {
      requestLiveFormTip(planPose.id, "Please show more of your body clearly in the camera frame.");
      setFeedback("⚠️", "Move your whole body into the frame so detection can be accurate.", "warning");
      setInstruction("Hold your full body visible in frame.");
      if (appState.machineState === 'HOLDING') {
          appState.machineState = 'WAITING'; appState.debounceStart = null;
          ui.timerCircle.classList.remove('active');
          playTone('error');
      }
      return;
  }

  let isPoseValid = false; let correctiveFeedback = "Get into position";

  if (!legsVisible || !armsVisible) {
      isPoseValid = false;
      correctiveFeedback = "Please show your full arms and legs clearly in the camera frame.";
  } else if (planPose.id === 'upward_salute') {
    let isArmsUp = lW.y < lS.y && rW.y < rS.y;
    let isStraight = lAngle > 120 && rAngle > 120; // Relaxed elbow threshold for back pain users
    if (!isArmsUp) correctiveFeedback = "Raise both hands high above your shoulders";
    else if (!isStraight) correctiveFeedback = "Stretch out and straighten your arms";
    else isPoseValid = true;
  } 
  else if (planPose.id === 'warrior_ii') {
    let isLHoriz = Math.abs(lW.y - lS.y) < 0.25, isRHoriz = Math.abs(rW.y - rS.y) < 0.25;
    let isStraight = lAngle > 130 && rAngle > 130;
    if (!isLHoriz || !isRHoriz) correctiveFeedback = "Keep your arms horizontally leveled";
    else if (!isStraight) correctiveFeedback = "Straighten your arms completely";
    else isPoseValid = true;
  }
  else if (planPose.id === 'tree_pose') {
    let isArmsUp = lW.y < lS.y && rW.y < rS.y;
    let isOneLegBent = (lLegAngle < 145 && rLegAngle > 155) || (rLegAngle < 145 && lLegAngle > 155);
    if (!isArmsUp) correctiveFeedback = "Raise your hands up";
    else if (!isOneLegBent && legsVisible) correctiveFeedback = "Bend one knee and rest it on your inner thigh";
    else isPoseValid = true; // Forgives leg cutoffs gently
  }
  else if (planPose.id === 'prayer_pose') {
    const handsTogether = Math.abs(lW.x - rW.x) < 0.14 && Math.abs(lW.y - rW.y) < 0.12;
    const handsAtChest = lW.y < lH.y && rW.y < rH.y && lW.y > lS.y && rW.y > rS.y;
    const elbowsBent = lAngle > 45 && lAngle < 150 && rAngle > 45 && rAngle < 150;
    // Allow both straight legs and the wide stance shown in your image
    const isStanding = lLegAngle > 130 && rLegAngle > 130; 
    if (!handsAtChest) correctiveFeedback = "Bring your palms together in front of your chest.";
    else if (!handsTogether) correctiveFeedback = "Press your palms gently together.";
    else if (!elbowsBent) correctiveFeedback = "Keep your elbows bent and close to your ribs.";
    else if (!isStanding && legsVisible) correctiveFeedback = "Stand up straight or in a wide stance.";
    else isPoseValid = true;
  }
  else if (planPose.id === 'mountain_pose') {
    let isArmsDown = lW.y > lS.y && rW.y > rS.y; // Wrists simply below shoulders is enough
    let isLegsStraight = lLegAngle > 135 && rLegAngle > 135; // Dropped to 135 to forgive extreme camera warp
    if(!isArmsDown) correctiveFeedback = "Keep your arms down by your sides";
    else if(!isLegsStraight && legsVisible) correctiveFeedback = "Stand up straight with your legs unbent";
    else isPoseValid = true;
  }
  else if (planPose.id === 'goddess_pose') {
    let isArmsBentRaised = lAngle > 55 && lAngle < 135 && rAngle > 55 && rAngle < 135 && lW.y < lS.y;
    let isSquatting = lLegAngle < 155 && rLegAngle < 155;
    if (!isArmsBentRaised) correctiveFeedback = "Bend elbows at 90 degrees and point hands up";
    else if (!isSquatting && legsVisible) correctiveFeedback = "Lower your hips into a wide squat";
    else isPoseValid = true;
  }
  else if (planPose.id === 'chair_pose') {
    let isArmsUp = lW.y < lS.y && rW.y < rS.y && lAngle > 130;
    let isSquatting = lLegAngle < 155 && rLegAngle < 155;
    if (!isArmsUp) correctiveFeedback = "Raise both arms straight up";
    else if (!isSquatting && legsVisible) correctiveFeedback = "Bend your knees like sitting in a chair";
    else isPoseValid = true;
  }
  else if (planPose.id === 'star_pose') {
    let isLHoriz = Math.abs(lW.y - lS.y) < 0.3, isRHoriz = Math.abs(rW.y - rS.y) < 0.3;
    let isArmsStraight = lAngle > 130 && rAngle > 130;
    let isWideStance = Math.abs(lA.x - rA.x) > 0.25; // Ankle X distance wide
    if (!isLHoriz || !isRHoriz || !isArmsStraight) correctiveFeedback = "Adjust arm alignment horizontally";
    else if (!isWideStance && legsVisible) correctiveFeedback = "Widen your stance for a full star pose";
    else isPoseValid = true;
  }

  // Analytics tracking
  if (appState.machineState === 'WAITING' || appState.machineState === 'HOLDING') {
      appState.framesEvaluated++;
      if (isPoseValid) appState.framesCorrect++;
  }

  // State Machine Execution
  const now = performance.now();
  if (appState.machineState === 'WAITING') {
    if (isPoseValid) {
      const posMessage = getRandomMessage('positive');
      setFeedback("✅", posMessage, "success"); setInstruction("Hold steady...");
      speakCoaching('positive');
      if (!appState.debounceStart) appState.debounceStart = now;
      if ((now - appState.debounceStart) > 1000) { 
        appState.machineState = 'HOLDING'; appState.holdStart = now; playTone('correct');
      }
    } else {
      appState.debounceStart = null; ui.timerCircle.style.display = 'none';
      requestLiveFormTip(planPose.id, correctiveFeedback);
      setFeedback("⚠️", correctiveFeedback, "warning"); setInstruction(correctiveFeedback);
      speakCoaching('correction');
    }
  } 
  else if (appState.machineState === 'HOLDING') {
    if (!isPoseValid) {
      appState.machineState = 'WAITING'; appState.debounceStart = null;
      playTone('error'); setInstruction("Adjust your posture"); setFeedback("❌", correctiveFeedback, "error");
      requestLiveFormTip(planPose.id, correctiveFeedback);
      speakCoaching('warning');
      if (ui.timerCircle) ui.timerCircle.classList.remove('active');
    } else {
      let elapsed = (now - appState.holdStart) / 1000;
      let remaining = Math.max(0, reqTime - elapsed);
      if (ui.timerCircle) { ui.timerCircle.style.display = 'flex'; ui.timerCircle.classList.add('active'); }
      setInstruction(`Hold for ${remaining.toFixed(1)}s`, remaining.toFixed(1) + "s");
      setFeedback("\u2705", "Great form! Keep holding it!", "success");
      
      if (elapsed >= reqTime) {
        appState.currentReps++; appState.totalCompleted++; updateSessionHeaders();
        playTone('rep'); if (ui.timerCircle) ui.timerCircle.classList.remove('active');
        
        let cheers = ["Woohoo! Great job!", "Excellent! You nailed it!", "Fantastic form!", "Amazing! Well done!"];
        speakInstruction(cheers[Math.floor(Math.random() * cheers.length)]);
        
        if (appState.currentReps >= planPose.reps) { advancePoseSequence(); } 
        else {
          appState.machineState = 'RELAXING'; appState.relaxPhaseStart = null;
          setInstruction("Great rep! Now relax..."); setFeedback("⏳", "Take a moment to relax", "warning");
        }
      }
    }
  }
  else if (appState.machineState === 'RELAXING') {
    if (ui.timerCircle) ui.timerCircle.style.display = 'none';
    if (!appState.relaxPhaseStart) appState.relaxPhaseStart = now;
    setFeedback("⏳", "Take a moment to relax", "success"); setInstruction("Get ready for the next one...");
    
    if ((now - appState.relaxPhaseStart) > 2000) { 
      appState.machineState = 'WAITING'; appState.debounceStart = null; setInstruction("Get into position");
    }
  }
}

function setInstruction(title, timerTxt) {
  if (ui.instructionTitle) ui.instructionTitle.innerText = title;
  if (timerTxt !== undefined) {
    if (timerTxt !== "") { 
      if (ui.instructionTimer) ui.instructionTimer.innerText = timerTxt; 
      if (ui.timerCircle) ui.timerCircle.style.display = 'flex'; 
    }
    else if (ui.timerCircle) ui.timerCircle.style.display = 'none';
  }
}

function setFeedback(icon, msg, type) {
  if (ui.feedbackIcon) ui.feedbackIcon.innerText = icon; 
  if (ui.feedbackMsg) ui.feedbackMsg.innerText = msg;
  if (ui.feedbackIcon) {
    if (type === 'success') { ui.feedbackIcon.style.color = '#00e676'; if (ui.instructionTitle) ui.instructionTitle.style.borderColor = 'rgba(0, 230, 118, 0.4)'; } 
    else if (type === 'error') { ui.feedbackIcon.style.color = '#ff5252'; if (ui.instructionTitle) ui.instructionTitle.style.borderColor = 'rgba(255, 82, 82, 0.4)'; } 
    else { ui.feedbackIcon.style.color = '#f1c40f'; if (ui.instructionTitle) ui.instructionTitle.style.borderColor = 'rgba(255,255,255,0.2)'; }
  }
}

window.speakText = (text) => {
  if (!text) return;
  const cleanText = text.replace(/🔊/g, '').trim();
  speakInstruction(cleanText, true);
};
