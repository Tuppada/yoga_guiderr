import { appState } from './appState.js';
import { ui } from './uiElements.js';
import { advancePoseSequence, setFeedback } from './sessionLogic.js';

let audioCtx = null;
export function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

export function playTone(type) {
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
    } catch (e) { }
}

export const synth = window.speechSynthesis;
let lastSpoken = "";
export function speakInstruction(text) {
    if (!text || synth.speaking || text === lastSpoken) return;
    lastSpoken = text;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0; utterance.pitch = 1.1;
    utterance.onend = () => { lastSpoken = ""; };
    synth.speak(utterance);
}

export let recognition = null;
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
        let transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
        console.log("Voice Command:", transcript);
        if (transcript.includes("pause")) {
            appState.isPaused = true;
            appState.isVoicePaused = true;
            speakInstruction("Session paused.");
            setFeedback("⏸️", "Session Paused via Voice", "warning");
            if (ui.sessionStatus) { ui.sessionStatus.innerText = "⏸ PAUSED"; ui.sessionStatus.style.color = "orange"; }
            if (ui.pauseResumeBtn) ui.pauseResumeBtn.innerText = "▶ Resume Workout";
        } else if (transcript.includes("resume") || transcript.includes("start") || transcript.includes("continue")) {
            appState.isPaused = false;
            appState.isVoicePaused = false;
            speakInstruction("Session resumed.");
            if (ui.sessionStatus) { ui.sessionStatus.innerText = "🟢 Active"; ui.sessionStatus.style.color = "#fff"; }
            if (ui.pauseResumeBtn) ui.pauseResumeBtn.innerText = "⏸ Pause Workout";
        } else if (transcript.includes("skip")) {
            speakInstruction("Skipping pose.");
            advancePoseSequence();
        }
    };
}
