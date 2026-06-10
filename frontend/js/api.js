// ── BACKEND API CALLS ──

async function apiOCR(file) {
  const fd = new FormData();
  fd.append('file', file);
  const resp = await fetch(`${API_BASE}/api/ocr`, { method: 'POST', body: fd });
  if (!resp.ok) throw new Error(`OCR API error: ${resp.status}`);
  return resp.json();
}

async function apiAnalyze(medObjects, allergies, conditions, lifestyle) {
  const resp = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ medications: medObjects, drugs: medObjects.map(m => m.name), allergies, conditions, lifestyle }),
  });
  if (!resp.ok) throw new Error(`Analyze API error: ${resp.status}`);
  return resp.json();
}

async function apiHealth() {
  const resp = await fetch(`${API_BASE}/health`);
  return resp.json();
}
