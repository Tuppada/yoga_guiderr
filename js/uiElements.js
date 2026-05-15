export const ui = document.readyState === 'loading' ? {} : {
    onboarding: document.getElementById('onboarding-section'),
    dashboard: document.getElementById('dashboard-section'),
    session: document.getElementById('session-section'),
    completion: document.getElementById('completion-section'),
    loading: document.getElementById('loading-overlay'),

    form: document.getElementById('user-form'),
    ageInput: document.getElementById('age'),
    healthInput: document.getElementById('health-problem'),

    planDetails: document.getElementById('plan-details'),
    startBtn: document.getElementById('start-yoga-btn'),
    calendarBtn: document.getElementById('add-calendar-btn'),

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

    endSessionBtn: document.getElementById('end-session-btn'),
    returnHomeBtn: document.getElementById('return-home-btn'),
    summaryReps: document.getElementById('summary-reps'),
    summaryAccuracy: document.getElementById('summary-accuracy')
};

export const getCanvasCtx = () => document.getElementById('output_canvas').getContext('2d');
