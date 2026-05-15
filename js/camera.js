import { appState } from './appState.js';
import { ui } from './uiElements.js';
import { predictWebcam } from './poseEngine.js';
import { synth, recognition } from './audio.js';

export async function startCamera() {
    const constraints = { video: { width: 640, height: 480, facingMode: "user" } };
    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        ui.webcam.srcObject = stream;
        ui.webcam.onloadeddata = () => {
            ui.webcam.play();
            appState.webcamRunning = true;
            window.requestAnimationFrame(predictWebcam);
        };
    } catch (err) { alert("Camera access is required for real-time pose detection."); }
}

export function stopCamera() {
    appState.webcamRunning = false;
    if (ui.webcam.srcObject) { ui.webcam.srcObject.getTracks().forEach(track => track.stop()); }
    ui.webcam.srcObject = null;
    synth.cancel();
    if (recognition) recognition.stop();
}
