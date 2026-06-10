// ── PATIENT APP STATE ──
const state = {
  patient: null,
  prescriptions: [],
  analysis: null,
  analysisTs: null,
  allergies: [],
  conditions: [],
  lifestyle: {},
};

let pidVisible = false;
let nameEditing = false;
let editMode = { allergy: false, cond: false, life: false };
let uploadedFile = null;
let draftMeds = [];
let editingDraftIdx = null;

const DEMO_MEDS = [
  { name: 'Amoxicillin', strength: '500 mg', dose: '1 capsule', frequency: '3 times/day', when: 'After meals', quantity: '15 capsules', duration: '5 days', instructions: 'Finish the full course.', source: 'scan' },
  { name: 'Ibuprofen', strength: '200 mg', dose: '2 tablets', frequency: 'As needed', when: 'After meals', quantity: '10 tablets', duration: '3 days', instructions: 'Avoid on an empty stomach.', source: 'scan' },
];

// ── INIT ──
function initApp() {
  state.patient = PatientDB.get();
  if (!state.patient) {
    window.location.href = '../index.html';
    return;
  }

  state.prescriptions = RxDB.getAll().map(rx => ({ ...rx, hospital: normalizeHospital(rx.hospital) }));
  state.analysis = AnalysisDB.get();
  state.analysisTs = AnalysisDB.getTs();
  state.allergies = HealthDB.getAllergies();
  state.conditions = HealthDB.getConditions();
  state.lifestyle = HealthDB.getLifestyle();

  renderHeader();
  renderSidebarPid();
  renderHome();
  renderRisk();
  renderProfile();
  renderRxHistory();
  refreshStats();

  // Restore lifestyle button states
  document.querySelectorAll('.lifestyle-btn').forEach(btn => {
    const lk = btn.dataset.lk;
    btn.classList.toggle('active', !!state.lifestyle[lk]);
  });
}

// ── NAVIGATION ──
const PAGE_TITLES = { home: 'Home', risk: '🚦 Risk Check', add: '+ Add Medications', profile: '👤 Profile' };

function navTo(section) {
  document.querySelectorAll('.app-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  $(`section-${section}`)?.classList.add('active');
  document.querySelector(`[data-section="${section}"]`)?.classList.add('active');
  $('page-title').textContent = PAGE_TITLES[section] || section;

  if (section === 'risk') renderRisk();
}

// ── HEADER ──
function renderHeader() {
  const p = state.patient;
  $('user-avatar').textContent = initials(p.name);
  $('user-name').textContent = p.name;
  $('user-sub').textContent = 'Age ' + (AGE_LABELS[p.age] || p.age || '—');
  $('home-greeting').textContent = `${greeting()}, ${p.name.split(' ')[0]}! 👋`;
  $('home-subtitle').textContent = 'Stay safe with your meds';
  $('profile-avatar').textContent = initials(p.name);
  $('profile-name').value = p.name;
  $('profile-age').textContent = '🎂 Age ' + (AGE_LABELS[p.age] || p.age || '—');
}

// ── PATIENT ID ──
function renderSidebarPid() {
  const id = state.patient?.id || '';
  const val = pidVisible ? id : maskID(id);
  $('sidebar-pid').textContent = val;
  $('profile-pid').textContent = val;
  $('pid-toggle-btn').textContent = pidVisible ? '🙈' : '👁';
  $('profile-pid-toggle').textContent = pidVisible ? '🙈' : '👁';
}

function togglePid() {
  if (!state.patient) return;
  pidVisible = !pidVisible;
  renderSidebarPid();
}

function copyID() {
  const id = state.patient?.id || '';
  navigator.clipboard?.writeText(id).then(() => toast('✅ Patient ID copied!'));
}

// ── STATS ──
function getAllMeds() {
  const map = new Map();
  state.prescriptions.forEach(rx => {
    const meds = rx.medications?.length ? rx.medications : (rx.drugs || []).map(d => ({ name: d }));
    meds.forEach(m => {
      const key = normalizeDrug(m.name);
      if (key) map.set(key, { ...m, lastUpdated: rx.date, hospital: rx.hospital });
    });
  });
  return Array.from(map.values());
}

function refreshStats() {
  const meds = getAllMeds();
  const an = state.analysis;
  const alertCount = an?.interactions?.filter(i => i.severity === 'dangerous').length || 0;

  $('stat-meds').textContent = meds.length;
  $('stat-rx').textContent = state.prescriptions.length;
  $('stat-alerts').textContent = alertCount;

  // Color alert stat card
  const alertCard = $('stat-card-alerts');
  alertCard.className = 'stat-card' + (alertCount > 0 ? ' stat-danger' : '');

  // Nav badge
  const badge = $('alert-badge');
  if (badge) { badge.style.display = alertCount > 0 ? 'inline' : 'none'; }
}

// ── HOME SECTION ──
function renderHome() {
  const meds = getAllMeds();
  const an = state.analysis;

  if (!meds.length) {
    setTrafficLights(null, 'tl-red', 'tl-yel', 'tl-grn');
    $('tl-label').textContent = 'STATUS';
    $('tl-title').textContent = 'Add your first medication';
    $('tl-sub').textContent = 'Use "Add Meds" to upload a prescription or enter manually.';
    $('home-risk-banner').innerHTML = '';
    $('home-meds').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <span class="empty-icon">💊</span>
        <p>No medications yet</p>
        <button class="btn btn-primary" onclick="navTo('add')">+ Add medications</button>
      </div>`;
    $('home-int-wrap').style.display = 'none';
    return;
  }

  const risk = an?.overall_risk || null;
  setTrafficLights(risk, 'tl-red', 'tl-yel', 'tl-grn');

  const labelMap = { safe: 'ALL CLEAR 🎉', caution: 'CAUTION ⚠️', dangerous: 'DANGER ⛔' };
  const titleMap = { safe: 'No dangerous interactions!', caution: 'Something to watch out for', dangerous: 'Talk to your doctor!' };
  const subMap   = { safe: 'Your meds look good together.', caution: 'A moderate interaction was found.', dangerous: 'A risky combination was detected.' };

  if (!an) {
    $('tl-label').textContent = 'STATUS';
    $('tl-title').textContent = 'Analysis pending';
    $('tl-sub').textContent = 'Save a prescription to check interactions.';
    setTrafficLights('pending', 'tl-red', 'tl-yel', 'tl-grn');
  } else {
    $('tl-label').textContent = labelMap[risk] || 'STATUS';
    $('tl-title').textContent = titleMap[risk] || '';
    const ts = state.analysisTs ? ` · Checked ${fmtTime(state.analysisTs)}` : '';
    $('tl-sub').textContent = (subMap[risk] || '') + ts;
  }

  $('home-risk-banner').innerHTML = riskBannerHTML(an);

  // Med cards
  $('home-meds').innerHTML = meds.map(raw => {
    const m = mergeKnowledge(raw);
    const sev = riskForDrug(m.name, an);
    return drugCardHTML(m, sev);
  }).join('');

  // Interactions
  if (an?.interactions?.length) {
    $('home-int-wrap').style.display = 'block';
    $('home-int-list').innerHTML = an.interactions.map(intCardHTML).join('');
  } else {
    $('home-int-wrap').style.display = 'none';
  }
}

function riskForDrug(name, an) {
  if (!an?.interactions) return 'safe';
  const n = normalizeDrug(name);
  let sev = 'safe';
  an.interactions.forEach(i => {
    if (normalizeDrug(i.drug1) === n || normalizeDrug(i.drug2) === n) {
      if (i.severity === 'dangerous') sev = 'dangerous';
      else if (i.severity === 'caution' && sev !== 'dangerous') sev = 'caution';
    }
  });
  return sev;
}

// ── RISK SECTION ──
function renderRisk() {
  const meds = getAllMeds();
  const an = state.analysis;
  const ts = state.analysisTs;

  $('risk-banner-wrap').innerHTML = riskBannerHTML(an, 'Add medications and save to see your risk report.');
  $('risk-last-checked').textContent = ts ? `Last checked: ${fmtDate(ts)} at ${fmtTime(ts)}` : 'Analysis not run yet';

  if (!meds.length) {
    $('risk-high').innerHTML = emptyRiskCard('No medications added yet');
    $('risk-caution').innerHTML = emptyRiskCard('Add meds to check');
    $('risk-safe').innerHTML = emptyRiskCard('Add meds to check');
    return;
  }

  const interactions = an?.interactions || [];
  const high = interactions.filter(i => i.severity === 'dangerous');
  const caution = interactions.filter(i => i.severity === 'caution');
  const riskyNames = new Set();
  interactions.forEach(i => { riskyNames.add(normalizeDrug(i.drug1)); riskyNames.add(normalizeDrug(i.drug2)); });
  const safeMeds = meds.filter(m => !riskyNames.has(normalizeDrug(m.name)));

  $('risk-high').innerHTML = high.length
    ? high.map(i => riskItemCard('dangerous', `${i.drug1} + ${i.drug2}`, i.description)).join('')
    : '<div class="drug-card drug-card-safe"><div class="drug-name">No high-risk interactions 🎉</div><div class="drug-desc">No dangerous combinations found.</div></div>';

  $('risk-caution').innerHTML = caution.length
    ? caution.map(i => riskItemCard('caution', `${i.drug1} + ${i.drug2}`, i.description)).join('')
    : '<div class="drug-card drug-card-safe"><div class="drug-name">No caution items</div><div class="drug-desc">No moderate interactions to flag.</div></div>';

  $('risk-safe').innerHTML = safeMeds.length
    ? safeMeds.map(m => riskItemCard('safe', `💊 ${m.name}`, 'No interactions detected with your other medications.')).join('')
    : '<div class="drug-card drug-card-safe"><div class="drug-name">All accounted for above</div><div class="drug-desc">All medications appear in the sections above.</div></div>';
}

function riskItemCard(severity, title, desc) {
  return `<div class="drug-card drug-card-${severity}"><div class="drug-name">${title}</div><div class="drug-desc">${desc}</div></div>`;
}

function emptyRiskCard(msg) {
  return `<div class="drug-card"><div class="drug-name" style="color:var(--gray-400)">${msg}</div></div>`;
}

async function rerunAnalysis() {
  const meds = getAllMeds();
  if (!meds.length) { toast('Add medications first!'); return; }
  await analyzeAll(meds);
}

// ── ANALYSIS ──
async function analyzeAll(medObjects) {
  showLoading(true);
  const steps = ['ls-1', 'ls-2', 'ls-3', 'ls-4'];
  steps.forEach(id => { const el = $(id); if (el) el.className = 'loading-step'; });

  const delay = ms => new Promise(r => setTimeout(r, ms));

  for (let i = 0; i < steps.length; i++) {
    if (i > 0) { const prev = $(steps[i - 1]); if (prev) prev.className = 'loading-step done'; }
    const cur = $(steps[i]); if (cur) cur.className = 'loading-step active';
    await delay(600);
  }

  try {
    let data = null;
    try {
      data = await apiAnalyze(medObjects, state.allergies, state.conditions, state.lifestyle);
    } catch (e) {
      console.warn('API failed, using local analysis:', e);
    }

    if (!data) data = localAnalyze(medObjects, state.allergies, state.conditions, state.lifestyle);

    state.analysis = data;
    state.analysisTs = new Date().toISOString();
    AnalysisDB.set(data);

    showLoading(false);
    refreshStats();
    renderHome();
    navTo('risk');
    toast('✅ Analysis complete!');
  } catch (err) {
    showLoading(false);
    toast('❌ Analysis failed — try again.');
    console.error(err);
  }
}

function showLoading(show) {
  const el = $('loading-overlay');
  if (el) el.classList.toggle('show', show);
}

// ── ADD MEDS — FILE UPLOAD ──
function handleFile(file) {
  uploadedFile = file;
  $('file-name').textContent = file.name;
  $('file-success').style.display = 'flex';
  $('scan-btn').disabled = false;
  $('progress-bar').style.display = 'block';
  setTimeout(() => { $('progress-fill').style.width = '100%'; }, 50);
}

function clearFile() {
  uploadedFile = null;
  $('file-input').value = '';
  $('file-success').style.display = 'none';
  $('ocr-result').style.display = 'none';
  $('scan-btn').disabled = true;
  $('progress-bar').style.display = 'none';
  $('progress-fill').style.width = '0';
}

async function runOCR() {
  if (!uploadedFile) { toast('Upload a prescription first!'); return; }
  const btn = $('scan-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Scanning…';

  try {
    let meds = [];
    try {
      const data = await apiOCR(uploadedFile);
      if (Array.isArray(data.medications)) meds = data.medications;
      else if (Array.isArray(data.drugs)) meds = data.drugs.map(d => typeof d === 'string' ? { name: d, source: 'scan' } : d);
    } catch (e) {
      console.warn('OCR API failed, using demo:', e);
      meds = DEMO_MEDS.map(m => ({ ...m }));
      toast('Demo: loaded sample prescription!');
    }

    if (!meds.length) {
      meds = DEMO_MEDS.map(m => ({ ...m }));
      toast('Demo: loaded sample prescription!');
    }

    meds = meds.map(m => ({
      name: titleCase(m.name || m.drug || ''),
      strength: m.strength || m.dosage || '',
      dose: m.dose || m.amount || m.sig || '',
      frequency: m.frequency || m.freq || '',
      when: m.when || m.timing || '',
      quantity: m.quantity || m.qty || '',
      duration: m.duration || '',
      instructions: m.instructions || m.note || '',
      source: 'scan',
    })).filter(m => m.name);

    meds.forEach(m => addDraftMed(m));
    renderOCRTags();
    toast(`✨ ${meds.length} medication(s) extracted! Review below.`);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Scan it!';
  }
}

function renderOCRTags() {
  if (!draftMeds.length) { $('ocr-result').style.display = 'none'; return; }
  $('ocr-result').style.display = 'block';
  $('ocr-tags').innerHTML = draftMeds.map(m => `<span class="chip chip-blue">${m.name}</span>`).join('');
}

// ── ADD MEDS — MANUAL ──
function getFormData(source = 'manual') {
  return {
    name: titleCase($('m-name').value),
    strength: $('m-strength').value.trim(),
    dose: $('m-dose').value.trim(),
    frequency: $('m-freq').value.trim(),
    when: $('m-when').value.trim(),
    quantity: $('m-qty').value.trim(),
    duration: $('m-duration').value.trim(),
    instructions: $('m-instr').value.trim(),
    source,
  };
}

function resetForm() {
  ['m-name', 'm-strength', 'm-dose', 'm-freq', 'm-when', 'm-qty', 'm-duration', 'm-instr'].forEach(id => $(id).value = '');
  editingDraftIdx = null;
  $('manual-add-btn').textContent = '+ Add medication';
}

function addManualMed() {
  const existing = editingDraftIdx !== null ? draftMeds[editingDraftIdx] : null;
  const med = getFormData(existing?.source || 'manual');
  if (!med.name) { toast('Enter a medication name!'); $('m-name').focus(); return; }

  if (editingDraftIdx !== null) {
    draftMeds[editingDraftIdx] = med;
    renderDraft();
    resetForm();
    toast('✅ Updated!');
    return;
  }

  addDraftMed(med);
  resetForm();
  toast('✅ Added to draft!');
}

function addDraftMed(med) {
  if (!med.name) return;
  const key = normalizeDrug(med.name);
  const dupIdx = draftMeds.findIndex(m => normalizeDrug(m.name) === key);
  if (dupIdx >= 0) { draftMeds[dupIdx] = med; }
  else { draftMeds.push(med); }
  renderDraft();
}

function removeDraftMed(i) {
  draftMeds.splice(i, 1);
  if (editingDraftIdx === i) resetForm();
  else if (editingDraftIdx !== null && editingDraftIdx > i) editingDraftIdx--;
  renderDraft();
}

function editDraftMed(i) {
  const m = draftMeds[i];
  editingDraftIdx = i;
  $('m-name').value = m.name || '';
  $('m-strength').value = m.strength || '';
  $('m-dose').value = m.dose || '';
  $('m-freq').value = m.frequency || '';
  $('m-when').value = m.when || '';
  $('m-qty').value = m.quantity || '';
  $('m-duration').value = m.duration || '';
  $('m-instr').value = m.instructions || '';
  $('manual-add-btn').textContent = 'Save changes';
  $('m-name').focus();
  toast('Loaded for editing!');
}

function renderDraft() {
  const section = $('draft-section');
  if (!draftMeds.length) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
  $('draft-count').textContent = `${draftMeds.length} medication${draftMeds.length !== 1 ? 's' : ''}`;
  $('save-rx-btn').textContent = `✅ Save ${draftMeds.length} medication${draftMeds.length !== 1 ? 's' : ''} to record`;

  $('draft-meds').innerHTML = draftMeds.map((m, i) => {
    const source = m.source === 'scan' ? 'From scan' : 'Manual';
    const editing = editingDraftIdx === i;
    return `
      <div class="med-detail-card">
        <div class="med-detail-head">
          <div>
            <div class="med-detail-title">💊 ${m.name}</div>
            <div class="med-detail-sub">${source}${editing ? ' · Editing now' : ''}</div>
          </div>
          <div style="display:flex;gap:5px">
            <button class="btn btn-ghost btn-sm" onclick="editDraftMed(${i})">${editing ? 'Editing' : 'Edit'}</button>
            <button class="btn-icon" onclick="removeDraftMed(${i})">✕</button>
          </div>
        </div>
        <div class="med-grid">
          <div class="med-field"><div class="med-field-label">Strength</div><div class="med-field-value">${m.strength || '—'}</div></div>
          <div class="med-field"><div class="med-field-label">Amount</div><div class="med-field-value">${m.dose || '—'}</div></div>
          <div class="med-field"><div class="med-field-label">Frequency</div><div class="med-field-value">${m.frequency || '—'}</div></div>
          <div class="med-field"><div class="med-field-label">When</div><div class="med-field-value">${m.when || '—'}</div></div>
          <div class="med-field"><div class="med-field-label">Quantity</div><div class="med-field-value">${m.quantity || '—'}</div></div>
          <div class="med-field"><div class="med-field-label">Duration</div><div class="med-field-value">${m.duration || '—'}</div></div>
        </div>
        ${m.instructions ? `<div class="med-instructions">${m.instructions}</div>` : ''}
      </div>`;
  }).join('');

  renderOCRTags();
}

async function saveRx() {
  if (!draftMeds.length) { toast('Add at least one medication!'); return; }

  const rx = {
    id: Date.now(),
    hospital: normalizeHospital($('hospital-input').value),
    date: new Date().toISOString(),
    medications: draftMeds.map(m => ({ ...m })),
  };

  state.prescriptions.push(rx);
  RxDB.setAll(state.prescriptions);
  toast(`✅ ${draftMeds.length} medication(s) saved!`);

  draftMeds = [];
  editingDraftIdx = null;
  renderDraft();
  renderOCRTags();
  resetForm();
  $('hospital-input').value = '';
  clearFile();
  refreshStats();
  renderRxHistory();

  await analyzeAll(getAllMeds());
}

// ── PROFILE SECTION ──
function toggleNameEdit() {
  const inp = $('profile-name');
  const btn = $('name-edit-btn');

  if (!nameEditing) {
    inp.removeAttribute('readonly');
    inp.classList.add('editing');
    inp.focus();
    inp.select();
    btn.textContent = 'Save';
    nameEditing = true;
    return;
  }

  const name = inp.value.trim();
  if (!name) { toast("Name can't be empty!"); return; }

  state.patient.name = name;
  PatientDB.set(state.patient);
  inp.setAttribute('readonly', '');
  inp.classList.remove('editing');
  btn.textContent = 'Edit';
  nameEditing = false;

  $('user-avatar').textContent = initials(name);
  $('user-name').textContent = name;
  $('profile-avatar').textContent = initials(name);
  toast('✅ Name updated!');
}

function toggleEdit(type) {
  editMode[type] = !editMode[type];
  const active = editMode[type];

  if (type === 'allergy') {
    $('allergy-edit-row').style.display = active ? 'block' : 'none';
    $('allergy-edit-btn').textContent = active ? 'Done' : 'Edit';
    renderAllergyChips();
  }
  if (type === 'cond') {
    $('cond-edit-row').style.display = active ? 'block' : 'none';
    $('cond-edit-btn').textContent = active ? 'Done' : 'Edit';
    renderCondChips();
  }
  if (type === 'life') {
    $('life-edit-row').style.display = active ? 'block' : 'none';
    $('life-edit-btn').textContent = active ? 'Done' : 'Edit';
    if (!active) HealthDB.setLifestyle(state.lifestyle);
    renderLifeChips();
  }
}

function addItem(type) {
  const isAllergy = type === 'allergy';
  const input = $(isAllergy ? 'allergy-input' : 'cond-input');
  const arr = isAllergy ? state.allergies : state.conditions;
  const val = titleCase(input.value.trim());
  if (!val) return;
  if (arr.includes(val)) { toast('Already added!'); return; }
  arr.push(val);
  if (isAllergy) HealthDB.setAllergies(arr);
  else HealthDB.setConditions(arr);
  input.value = '';
  isAllergy ? renderAllergyChips() : renderCondChips();
}

function removeAllergy(i) {
  state.allergies.splice(i, 1);
  HealthDB.setAllergies(state.allergies);
  renderAllergyChips();
}

function removeCond(i) {
  state.conditions.splice(i, 1);
  HealthDB.setConditions(state.conditions);
  renderCondChips();
}

function renderAllergyChips() {
  const el = $('allergy-chips');
  if (!state.allergies.length) { el.innerHTML = '<span class="empty-chips">None added</span>'; return; }
  el.innerHTML = state.allergies.map((a, i) =>
    `<span class="chip chip-blue">${a}${editMode.allergy ? `<span class="chip-del" onclick="removeAllergy(${i})">×</span>` : ''}</span>`
  ).join('');
}

function renderCondChips() {
  const el = $('cond-chips');
  if (!state.conditions.length) { el.innerHTML = '<span class="empty-chips">None added</span>'; return; }
  el.innerHTML = state.conditions.map((c, i) =>
    `<span class="chip chip-blue">${c}${editMode.cond ? `<span class="chip-del" onclick="removeCond(${i})">×</span>` : ''}</span>`
  ).join('');
}

function renderLifeChips() {
  const el = $('life-chips');
  const active = Object.entries(state.lifestyle).filter(([, v]) => v).map(([k]) => LIFESTYLE_LABELS[k] || k);
  if (!active.length) { el.innerHTML = '<span class="empty-chips">None selected</span>'; return; }
  el.innerHTML = active.map(a => `<span class="chip chip-green">${a}</span>`).join('');
}

function toggleLife(btn) {
  const lk = btn.dataset.lk;
  state.lifestyle[lk] = !state.lifestyle[lk];
  HealthDB.setLifestyle(state.lifestyle);
  btn.classList.toggle('active', !!state.lifestyle[lk]);
  renderLifeChips();
}

// ── PRESCRIPTION HISTORY ──
function renderProfile() {
  renderAllergyChips();
  renderCondChips();
  renderLifeChips();
  renderSidebarPid();
}

function renderRxHistory() {
  const el = $('rx-history');
  if (!state.prescriptions.length) {
    el.innerHTML = '<div class="empty-state"><span class="empty-icon">📋</span><p>No prescriptions yet</p></div>';
    return;
  }

  el.innerHTML = [...state.prescriptions].reverse().map(rx => {
    const meds = rx.medications?.length ? rx.medications : (rx.drugs || []).map(d => ({ name: d }));
    const drugChips = meds.map(m => rxChip(m.name)).join('');
    return `
      <div class="rx-item">
        <div class="rx-hospital">🏥 ${normalizeHospital(rx.hospital)}</div>
        <div class="rx-date">${fmtDate(rx.date)}</div>
        <div class="rx-drugs">${drugChips}</div>
      </div>`;
  }).join('');
}

// ── PDF EXPORT ──
function exportPDF() {
  const patient = state.patient;
  const meds = getAllMeds();
  const an = state.analysis;

  if (!patient) { toast('No patient data to export!'); return; }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const W = 210, M = 18;
    let y = 20;

    // Colors
    const CLR = {
      safe:      [30, 132, 73],
      caution:   [183, 119, 13],
      dangerous: [146, 43, 33],
      blue:      [46, 123, 196],
      gray:      [107, 114, 128],
      dark:      [17, 24, 39],
    };

    const addText = (text, x, yPos, size, color = CLR.dark, style = 'normal') => {
      doc.setFontSize(size);
      doc.setFont('helvetica', style);
      doc.setTextColor(...color);
      doc.text(text, x, yPos);
    };

    const lineBreak = (h = 5) => { y += h; };

    // Header
    doc.setFillColor(46, 123, 196);
    doc.rect(0, 0, W, 28, 'F');
    addText('🚦 MediSignal', M, 11, 18, [255, 255, 255], 'bold');
    addText('Know before you take — Medication Safety Report', M, 19, 9, [200, 220, 255]);
    addText(`Generated: ${new Date().toLocaleString()}`, W - M, 23, 8, [200, 220, 255], 'normal');
    doc.setFontSize(8); doc.setTextColor(200, 220, 255);
    doc.text(`Generated: ${new Date().toLocaleString()}`, W - M, 23, { align: 'right' });

    y = 38;

    // Patient info
    addText('Patient Information', M, y, 13, CLR.dark, 'bold'); y += 7;
    doc.setDrawColor(230, 230, 230); doc.line(M, y, W - M, y); y += 5;
    addText(`Name: ${patient.name}`, M, y, 10); y += 6;
    addText(`Age Range: ${AGE_LABELS[patient.age] || patient.age || '—'}`, M, y, 10); y += 6;
    addText(`Patient ID: ****${String(patient.id || '').slice(-2)}`, M, y, 10, CLR.gray); y += 6;
    addText(`Allergies: ${state.allergies.join(', ') || 'None'}`, M, y, 10); y += 6;
    addText(`Conditions: ${state.conditions.join(', ') || 'None'}`, M, y, 10); y += 6;
    const activeLifestyle = Object.entries(state.lifestyle).filter(([, v]) => v).map(([k]) => LIFESTYLE_LABELS[k] || k);
    addText(`Lifestyle: ${activeLifestyle.join(', ') || 'None'}`, M, y, 10); y += 10;

    // Risk summary
    if (an) {
      const risk = an.overall_risk || 'safe';
      const riskColor = risk === 'dangerous' ? CLR.dangerous : risk === 'caution' ? CLR.caution : CLR.safe;
      const riskLabel = { safe: 'ALL CLEAR', caution: 'CAUTION', dangerous: 'ACTION NEEDED' }[risk];

      doc.setFillColor(...riskColor);
      doc.roundedRect(M, y, W - M * 2, 22, 3, 3, 'F');
      addText(`${riskLabel}`, M + 5, y + 8, 13, [255, 255, 255], 'bold');
      const short = an.summary?.length > 80 ? an.summary.substring(0, 80) + '…' : (an.summary || '');
      addText(short, M + 5, y + 16, 9, [255, 255, 255]);
      y += 28;
    }

    // Medications
    if (meds.length) {
      addText('Active Medications', M, y, 13, CLR.dark, 'bold'); y += 7;
      doc.line(M, y, W - M, y); y += 5;

      meds.forEach(raw => {
        const m = mergeKnowledge(raw);
        if (y > 260) { doc.addPage(); y = 20; }
        addText(`• ${m.name}`, M, y, 11, CLR.dark, 'bold'); y += 5;
        addText(m.description || '', M + 5, y, 9, CLR.gray); y += 5;
        const details = [m.strength, m.dose, m.frequency, m.when].filter(Boolean).join('  ·  ');
        if (details) { addText(details, M + 5, y, 9, CLR.gray); y += 5; }
        if (m.warnings?.length) { addText(`⚠️ ${m.warnings.join(' · ')}`, M + 5, y, 9, CLR.caution); y += 5; }
        y += 3;
      });
      y += 5;
    }

    // Interactions
    const interactions = an?.interactions || [];
    if (interactions.length) {
      if (y > 240) { doc.addPage(); y = 20; }
      addText('Drug Interactions', M, y, 13, CLR.dark, 'bold'); y += 7;
      doc.line(M, y, W - M, y); y += 5;

      interactions.forEach(it => {
        if (y > 270) { doc.addPage(); y = 20; }
        const col = it.severity === 'dangerous' ? CLR.dangerous : it.severity === 'caution' ? CLR.caution : CLR.safe;
        addText(`${it.drug1} + ${it.drug2}`, M, y, 10, col, 'bold'); y += 5;
        const desc = it.description?.length > 100 ? it.description.substring(0, 100) + '…' : (it.description || '');
        addText(desc, M + 5, y, 9, CLR.gray); y += 7;
      });
    }

    // Footer
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(8);
      doc.setTextColor(...CLR.gray);
      doc.text('MediSignal — This report is for informational purposes only and is not a substitute for professional medical advice.', M, 290, { maxWidth: W - M * 2 });
    }

    doc.save(`MediSignal_Report_${patient.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
    toast('📄 PDF exported!');
  } catch (e) {
    console.error(e);
    toast('❌ PDF export failed. Make sure jsPDF is loaded.');
  }
}

// ── EVENT LISTENERS ──
document.addEventListener('DOMContentLoaded', () => {
  initApp();

  // File input change
  $('file-input').addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

  // Drag and drop
  const zone = $('drop-zone');
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('over');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });

  // Enter key shortcuts for health inputs
  $('allergy-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addItem('allergy'); } });
  $('cond-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addItem('cond'); } });
  $('m-name').addEventListener('keydown', e => { if (e.key === 'Enter') addManualMed(); });
});
