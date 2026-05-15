<<<<<<< HEAD
# 🧘‍♀️ ZenAI - AI-Powered Yoga Assistant

<div align="center">
  <img src="https://img.shields.io/badge/ZenAI-Premium%20Guided%20Yoga-8A2BE2?style=for-the-badge&logo=yoga&logoColor=white" alt="ZenAI Logo" />
  <h1>ZenAI - AI-Powered Yoga Assistant</h1>
  <p>Your intelligent, real-time yoga instructor powered by Deep Learning, Computer Vision, and Large Language Models.</p>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Node.js](https://img.shields.io/badge/Node.js-18.x-green.svg)](https://nodejs.org/)
  [![MediaPipe](https://img.shields.io/badge/AI-MediaPipe-orange.svg)](https://mediapipe.dev/)
  [![Ollama](https://img.shields.io/badge/AI-Phi4--Mini-purple.svg)](https://ollama.ai/)
  [![SQLite](https://img.shields.io/badge/DB-SQLite-blue.svg)](https://www.sqlite.org/)
</div>

---

## 📖 Overview

**ZenAI** is a full-stack, AI-powered web application that provides personalized yoga instruction with real-time pose detection, AI-generated routines, and voice coaching. Using your webcam, ZenAI tracks your body in real-time, calculates joint angles to ensure proper form, provides spoken audio feedback, and tracks your progress through a gamified point system.

Whether you're a beginner or advanced yogi, ZenAI curates automated sequences targeting specific health goals like **Stress Relief, Back Pain, Diabetes Control, Blood Pressure, Heart Health, Weight Loss, and Belly Fat Reduction**.

---

## ✨ Features

### 🎯 Core Features

| Feature | Description |
|:--------|:------------|
| **Real-Time Pose Estimation** | Uses Google MediaPipe's Vision AI to track 33 3D body landmarks at 60 FPS on the client-side |
| **Injury Prevention System** | Evaluates real-time geometric strain (back angle <160°, knee angle <70°) with live visual badges |
| **Adaptive AI Coaching** | Dynamically adjusts difficulty based on performance (+5s for great form, -5s for struggling) |
| **State Machine Logic** | 3-state detection engine: Waiting → Holding → Relaxing with debouncing |
| **Voice Commands** | Hands-free control: "ZenAI Pause", "Resume", "Skip" using WebSpeech API |
| **Text-to-Speech Coaching** | Speaks instructions, corrections, and encouragement using SpeechSynthesis |

### 🧠 AI-Powered Features (Ollama Phi-4 Mini)

| Feature | Endpoint | Description |
|:--------|:---------|:------------|
| **Personalized Plan Generation** | `/api/ai/recommend` | AI generates custom yoga sequences based on health profile |
| **Pose Safety Check** | `/api/ai/check-pose` | Evaluates if a pose is safe for user's medical conditions |
| **Session Debrief** | `/api/ai/session-debrief` | AI analyzes session performance and provides personalized feedback |
| **Mood-Based Plan Adjustment** | `/api/ai/mood-plan` | Adjusts routine based on user's current mood (tired, anxious, etc.) |
| **Weekly Wellness Report** | `/api/ai/weekly-report` | AI generates comprehensive weekly progress analysis |
| **Live Form Tips** | `/api/ai/form-tip` | Real-time corrective feedback during pose execution |
| **AI Chat Coach** | `/api/ai/chat` | Conversational AI assistant for yoga questions (SSE streaming) |

### 🗂️ Database & Persistence

- **User Profiles**: Health concerns, medical history, surgeries, fitness level, mood tracking
- **Session History**: Duration, accuracy, reps completed, AI-generated debriefs
- **Gamification**: Zen Points (✨), streak days, yoga levels (Beginner → Grand Master)
- **Leaderboard**: Global ranking of users by zen_points

### 🧘 Pose Library

ZenAI evaluates proper form for 8 yoga poses:

| Pose ID | Name | Detection Criteria |
|:--------|:-----|:-------------------|
| `upward_salute` | Upward Salute | Arms raised above shoulders, straight elbows |
| `warrior_ii` | Warrior II | Arms horizontal, legs wide stance |
| `tree_pose` | Tree Pose | One leg straight, other bent at knee |
| `mountain_pose` | Mountain Pose | Arms at sides, legs straight |
| `prayer_pose` | Namaste (Prayer) | Hands at chest, palms together, standing straight |
| `goddess_pose` | Goddess Pose | Squat position, elbows bent 90° |
| `chair_pose` | Chair Pose | Arms up, knees bent (sitting position) |
| `star_pose` | Star Pose | Arms horizontal, wide stance |

### 📊 Safety System

```
Risk Assessment Matrix:
├── SAFE (Green)     : riskPoints ≤ 30  → 🟢 "SAFE" badge
├── WARNING (Yellow): riskPoints ≤ 60  → 🟡 "WARNING" badge + audio warning
└── HIGH RISK (Red)  : riskPoints > 60  → 🔴 "HIGH RISK" badge + voice alert
```

**Risk Calculation:**
- Knee angle < 70°: +30 points (knee strain)
- Back angle < 160°: +30 points (back strain)  
- Arm angle < 150°: +20 points (arm strain)

---

## 🛠️ Technology Stack

| Component | Technology |
|:-----------|:-----------|
| **Frontend** | Vanilla HTML5, CSS3 (Glassmorphism), Vanilla JS |
| **AI Vision** | MediaPipe Pose Landmarker Lite (WebAssembly) |
| **LLM AI** | Ollama + Phi-4 Mini (local LLM) |
| **Backend** | Node.js + Express.js |
| **Database** | SQLite3 |
| **Charts** | Chart.js |
| **Web APIs** | WebRTC, SpeechSynthesis, SpeechRecognition, WebAudio |

---

## 🔄 End-to-End Workflow

```mermaid
flowchart TD
    subgraph Onboarding
        A[User opens app] --> B[Health Wizard]
        B --> C{Select Goal}
        C -->|Back Pain| D[back_pain]
        C -->|Stress| E[stress]
        C -->|Diabetes| F[diabetes]
        D --> G[Medical History]
        E --> G
        F --> G
        G --> H[Surgeries]
        H --> I[Fitness Level]
        I --> J[Mood Selection]
        J --> K[Profile Review]
    end

    subgraph PlanGeneration
        K --> L[/api/users\nPOST]
        L --> M[Save to SQLite]
        M --> N[/api/ai/recommend\nPOST]
        N --> O{Ollama Available?}
        O -->|Yes| P[Phi-4 Mini\nGenerate Plan]
        O -->|No| Q[Offline Safety\nMatrix Fallback]
        P --> R[Validate JSON]
        Q --> R
        R --> S[Safe Plan]
        S --> T[Dashboard Display]
    end

    subgraph Session
        T --> U[Start Yoga Session]
        U --> V[Initialize MediaPipe]
        V --> W[Start Webcam]
        W --> X[Real-time Pose Detection]
        X --> Y{Joint Angle Check}
        Y -->|Valid| Z[State: HOLDING]
        Y -->|Invalid| AA[State: WAITING]
        Z --> AB[Count Rep]
        AA --> AC[Audio Correction]
        AC --> X
        AB --> AD{Reps Complete?}
        AD -->|Yes| AE[Next Pose]
        AD -->|No| X
        AE --> AF{All Poses Done?}
        AF -->|No| AG[Load Next Pose]
        AF -->|Yes| AH[End Session]
    end

    subgraph PostSession
        AH --> AI[/api/ai/session-debrief\nPOST]
        AI --> AJ[AI Debrief]
        AJ --> AK[Save Session]
        AK --> AL[Update Points]
        AL --> AM[Completion Screen]
    end
```

---

## 🏛️ System Architecture

```mermaid
graph TD
    classDef frontend fill:#1E1E2F,stroke:#8A2BE2,stroke-width:2px,color:#fff;
    classDef aiEngine fill:#2c1e4a,stroke:#e91e63,stroke-width:2px,color:#fff;
    classDef llm fill:#4a1e2c,stroke:#9c27b0,stroke-width:2px,color:#fff;
    classDef backend fill:#1f3a93,stroke:#00bcd4,stroke-width:2px,color:#fff;
    classDef db fill:#004d40,stroke:#4caf50,stroke-width:2px,color:#fff;

    subgraph Client_Side [🌐 ZenAI Frontend - Browser]
        UI[💻 UI Layer<br/>Onboarding/Dashboard]:::frontend
        Voice[🗣️ Voice Control<br/>Speech Recognition/TTS]:::frontend
        Webcam[🎥 Webcam Feed]:::frontend

        subgraph Vision_Pipeline [📷 MediaPipe Vision AI]
            MP[Pose Landmarker Lite]:::aiEngine
            Angle[📐 Joint Angle Analysis]:::aiEngine
            StateMachine[⚙️ Hold/Relax State Machine]:::aiEngine
            Safety[🛡️ Injury Prevention System]:::aiEngine
        end

        Webcam --> MP
        MP --> Angle
        Angle --> StateMachine
        Angle --> Safety
        StateMachine --> Voice
    end

    subgraph Backend_Server [⚙️ Express Node.js Server]
        API[🚀 REST API Endpoints]:::backend
        Auth[👤 User/Profile Management]:::backend
        Logic[🧠 Safety Matrix & Fallbacks]:::backend
        Database[(🗄️ SQLite - yoga.db)]:::db
    end

    subgraph AI_Core [� AI Intelligence Layer]
        direction TB
        Ollama[🦙 Ollama Local LLM<br/>Phi-4 Mini]:::llm
        CloudAI[☁️ Cloud Providers<br/>Gemini / OpenRouter]:::llm
        Offline[🔌 Offline Safety Matrix]:::llm
    end

    %% Data Flows
    UI <--> API
    API <--> Database
    API <--> Logic
    Logic <--> AI_Core
    Vision_Pipeline -- Session Data --> UI
    UI -- Sync Profile --> API
    API -- Recommendations --> UI

    %% Styling
    linkStyle default stroke:#b065f0,stroke-width:1px;
```

---

## 🙌 Credits

- **Shreya T** — project idea and core implementation
- **Shreya R Hipparagi** — design support, testing, and collaboration


## 📡 API Endpoints

### User Management
| Method | Endpoint | Description |
|:-------|:---------|:------------|
| POST | `/api/users` | Create or update user profile |
| GET | `/api/users/:userId` | Get user by ID |

### Session Tracking
| Method | Endpoint | Description |
|:-------|:---------|:------------|
| POST | `/api/sessions` | Save completed session |
| GET | `/api/sessions/:userId` | Get session history (last 20) |

### Leaderboard
| Method | Endpoint | Description |
|:-------|:---------|:------------|
| GET | `/api/leaderboard` | Top 10 users by zen_points |

### AI Endpoints
| Method | Endpoint | Description |
|:-------|:---------|:------------|
| POST | `/api/ai/recommend` | Generate personalized yoga plan |
| POST | `/api/ai/check-pose` | Check pose safety for user |
| POST | `/api/ai/chat` | AI Coach chat (SSE streaming) |
| POST | `/api/ai/session-debrief` | Post-session AI analysis |
| POST | `/api/ai/mood-plan` | Adjust plan based on mood |
| POST | `/api/ai/weekly-report` | Weekly wellness report |
| POST | `/api/ai/form-tip` | Real-time form correction |

### Health
| Method | Endpoint | Description |
|:-------|:---------|:------------|
| GET | `/api/health` | Server health check |

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Ollama installed locally (`ollama serve`) - *Optional if using Cloud AI Providers*
- Modern browser with webcam (Chrome/Edge)

### Installation

```bash
# Clone repository
git clone https://github.com/ShreyaRHipparagi/yoga_guider.git
cd yoga_guider

# Install dependencies
npm install

# Create/edit .env (Ensure you have API keys for cloud providers)
# OPEN_ROUTER_API=your_openrouter_key
# GEMINI_API_KEY=your_google_genai_key
# AI_PROVIDER=ollama (or openrouter / genai)

# If using Ollama, ensure it is running
ollama serve

# Run the app (Starts both Vite and Express Server)
npm run dev
```

### Quick Fixes & Troubleshooting
- **Onboarding Navigation**: If you cannot click "Next", ensure all required fields in the current step are filled. Step 1 requires Username, Age, and Primary Goal.
- **Port Conflicts**: The app uses Port 5173 for Frontend and Port 3000 for Backend. Ensure these are free.
- **AI Backend**: You can switch between Local (Ollama) and Cloud (OpenRouter/GenAI) providers in the Onboarding Step 5 or the Dashboard.

### Access
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3000`
- Choose backend in UI: `Ollama (Local)` / `OpenRouter (Online)` / `GenAI Studio (Google)`

---

## 📁 Project Structure

```
yoga_guider/
├── index.html          # Main HTML with all UI sections
├── style.css           # Glassmorphism styling
├── main.js             # Frontend logic (1549 lines)
├── server.js           # Express backend with AI integration
├── package.json        # Dependencies
├── vite.config.js      # Vite configuration
├── database/          # SQLite storage
│   └── yoga.db
├── js/
│   ├── pose-safety.js      # Safety evaluation logic
│   └── phi4-prompts.js     # LLM prompt builders
└── images/             # Pose reference images
    ├── upward_salute.png
    ├── warrior_ii.png
    ├── tree_pose.png
    ├── mountain_pose.png
    ├── goddess_pose.png
    ├── chair_pose.png
    ├── star_pose.png
    └── prayer_pose.png
```

---

## 🏆 Gamification System

### Level Progression
| Points | Level |
|:-------|:------|
| 0-149 | Beginner 🌱 |
| 150-499 | Intermediate 🧘 |
| 500-999 | Advanced 💪 |
| 1000-1999 | Master Yogi 🌟 |
| 2000+ | Grand Master 🏆 |

### Points Calculation
```javascript
// Points per session
const points = Math.round((durationMinutes * 10) + 
              (accuracy >= 80 ? 25 : accuracy >= 60 ? 10 : 0) + 
              (reps >= 10 ? 15 : 0));
```

---

## 🔧 Configuration

### Environment Variables
```javascript
// server.js defaults
PORT = 3000
OLLAMA_BASE = 'http://localhost:11434'
PRIMARY_MODEL = 'phi4-mini'
```

### Rate Limiting
- Default: 20 requests/minute per IP
- Custom limits via `rl(maxRequests)` middleware

---

## 📄 License

MIT License - Built for hackathons to democratize intelligent health assistance.

---

<div align="center">
  <p><i>Namaste! 🙏</i></p>
  <p>Built with ❤️ for intelligent health assistance</p>
</div>
