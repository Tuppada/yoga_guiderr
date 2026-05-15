#!/usr/bin/env node

const OLLAMA_BASE = 'http://localhost:11434';
const MODEL_NAME = 'phi4-mini';

function log(message) {
  process.stdout.write(`${message}\n`);
}

function error(message) {
  process.stderr.write(`${message}\n`);
}

async function readJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}${body ? ` - ${body.slice(0, 200)}` : ''}`);
  }
  return response.json();
}

async function isOllamaReachable() {
  try {
    await readJson(`${OLLAMA_BASE}/api/tags`);
    return true;
  } catch {
    return false;
  }
}

function hasPhi4Mini(models = []) {
  return models.some(model => {
    const name = String(model?.name || '');
    return name === MODEL_NAME || name.startsWith(`${MODEL_NAME}:`);
  });
}

async function pullModel() {
  log(`Pulling ${MODEL_NAME} from Ollama...`);

  const response = await fetch(`${OLLAMA_BASE}/api/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: MODEL_NAME, stream: true })
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Pull failed: HTTP ${response.status}${body ? ` - ${body.slice(0, 200)}` : ''}`);
  }

  if (!response.body) {
    log('Pull request accepted, but no progress stream was returned.');
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      try {
        const chunk = JSON.parse(trimmed);
        if (chunk.status) log(chunk.status);
        if (chunk.error) throw new Error(chunk.error);
      } catch (err) {
        error(`Unexpected Ollama response: ${trimmed}`);
        if (err instanceof Error && err.message) throw err;
      }
    }
  }

  if (buffer.trim()) {
    try {
      const chunk = JSON.parse(buffer.trim());
      if (chunk.status) log(chunk.status);
      if (chunk.error) throw new Error(chunk.error);
    } catch (err) {
      error(`Unexpected Ollama response: ${buffer.trim()}`);
      if (err instanceof Error && err.message) throw err;
    }
  }
}

async function main() {
  log(`Checking Ollama at ${OLLAMA_BASE}...`);

  const reachable = await isOllamaReachable();
  if (!reachable) {
    error('Ollama is not reachable at http://localhost:11434.');
    error('Install and start Ollama first, then rerun this script.');
    error('Suggested install: https://ollama.com');
    process.exitCode = 1;
    return;
  }

  const tags = await readJson(`${OLLAMA_BASE}/api/tags`);
  if (hasPhi4Mini(tags.models || [])) {
    log(`${MODEL_NAME} is already available.`);
    return;
  }

  log(`${MODEL_NAME} was not found locally.`);
  try {
    await pullModel();
    log(`${MODEL_NAME} is ready.`);
  } catch (err) {
    error(`Failed to pull ${MODEL_NAME}.`);
    error(err instanceof Error ? err.message : String(err));
    error(`You can also run: ollama pull ${MODEL_NAME}`);
    process.exitCode = 1;
  }
}

main().catch(err => {
  error(err instanceof Error ? err.stack || err.message : String(err));
  process.exitCode = 1;
});
