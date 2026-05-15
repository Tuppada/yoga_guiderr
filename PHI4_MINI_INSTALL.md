# Phi-4-Mini Installation Guide

## Step 1: Install Ollama

Download and install Ollama from: https://ollama.com

Or use this command in PowerShell (管理员/Administrator):

```powershell
# Download and install Ollama
winget install Ollama.Ollama
```

After installation, Ollama will run at `http://localhost:11434`

---

## Step 2: Pull Phi-4-Mini Model

Open a new terminal and run:

```bash
ollama pull phi4-mini
```

This will download the model (~2.5GB).

---

## Step 3: Test the Model

```bash
ollama run phi4-mini
```

Try a sample prompt:
```
User has arthritis and had knee surgery. Recommend safe yoga poses.
```

---

## Step 4: Verify Running

```bash
ollama list
```

You should see `phi4-mini` in the list.

---

## Integration with Your Yoga Project

Once installed, add this to your `server.js`:

```javascript
// LLM Integration endpoint
app.post('/api/analyze-pose', async (req, res) => {
  const { userConditions, poseName, jointAngles } = req.body;
  
  const response = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      model: 'phi4-mini',
      prompt: `User medical conditions: ${userConditions}
               Pose: ${poseName}
               Joint angles: ${JSON.stringify(jointAngles)}
               Is this pose safe for this user? What are the risks?`,
      stream: false
    }
  });
  
  const data = await response.json();
  res.json({ analysis: data.response });
});
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Ollama not found | Restart your terminal |
| Model too slow | Close other apps to free RAM |
| Out of memory | Use smaller model: `ollama run llama3.2:3b` |

---

## Quick Install Commands (Copy-Paste)

```powershell
# 1. Install Ollama (if not installed, download from ollama.com)
# 2. Run in terminal:
ollama pull phi4-mini
# 3. Test:
ollama run phi4-mini "Hello"
```