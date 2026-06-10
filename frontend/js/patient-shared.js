// ── SHARED STATE (모든 환자 페이지에서 공유) ──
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

// ── INIT (모든 페이지 DOMContentLoaded 에서 먼저 호출) ──
function initShared() {
  state.patient = PatientDB.get();
  if (!state.patient) { window.location.href = '../index.html'; return false; }

  state.prescriptions = RxDB.getAll().map(rx => ({ ...rx, hospital: normalizeHospital(rx.hospital) }));
  state.analysis      = AnalysisDB.get();
  state.analysisTs    = AnalysisDB.getTs();
  state.allergies     = HealthDB.getAllergies();
  state.conditions    = HealthDB.getConditions();
  state.lifestyle     = HealthDB.getLifestyle();

  renderHeader();
  renderSidebarPid();
  setActiveNav();
  setPageTitle();
  refreshStats();
  return true;
}

// ── NAVIGATION ──
const PAGE_TITLES = {
  'home.html':    'Home',
  'risk.html':    '🚦 Risk Check',
  'add.html':     '+ Add Medications',
  'profile.html': '👤 Profile',
};

function setPageTitle() {
  const page = window.location.pathname.split('/').pop() || 'home.html';
  const el = $('page-title');
  if (el) el.textContent = PAGE_TITLES[page] || 'MediSignal';
}

function setActiveNav() {
  const page = window.location.pathname.split('/').pop() || 'home.html';
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
}

// ── HEADER ──
function renderHeader() {
  const p = state.patient;
  const el = id => $(id);
  if (el('user-avatar')) el('user-avatar').textContent = initials(p.name);
  if (el('user-name'))   el('user-name').textContent   = p.name;
  if (el('user-sub'))    el('user-sub').textContent    = 'Age ' + (AGE_LABELS[p.age] || '—');
}

// ── PATIENT ID ──
function renderSidebarPid() {
  const id  = state.patient?.id || '';
  const val = pidVisible ? id : maskID(id);
  if ($('sidebar-pid'))      $('sidebar-pid').textContent      = val;
  if ($('profile-pid'))      $('profile-pid').textContent      = val;
  if ($('pid-toggle-btn'))   $('pid-toggle-btn').textContent   = pidVisible ? '🙈' : '👁';
  if ($('profile-pid-toggle')) $('profile-pid-toggle').textContent = pidVisible ? '🙈' : '👁';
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
  const meds       = getAllMeds();
  const alertCount = state.analysis?.interactions?.filter(i => i.severity === 'dangerous').length || 0;

  if ($('stat-meds'))   $('stat-meds').textContent   = meds.length;
  if ($('stat-rx'))     $('stat-rx').textContent     = state.prescriptions.length;
  if ($('stat-alerts')) $('stat-alerts').textContent = alertCount;

  const alertCard = $('stat-card-alerts');
  if (alertCard) alertCard.className = 'stat-card' + (alertCount > 0 ? ' stat-danger' : '');

  const badge = $('alert-badge');
  if (badge) badge.style.display = alertCount > 0 ? 'inline' : 'none';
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
    try { data = await apiAnalyze(medObjects, state.allergies, state.conditions, state.lifestyle); }
    catch (e) { console.warn('API failed, using local:', e); }

    if (!data) data = localAnalyze(medObjects, state.allergies, state.conditions, state.lifestyle);

    state.analysis   = data;
    state.analysisTs = new Date().toISOString();
    AnalysisDB.set(data);

    showLoading(false);
    toast('✅ Analysis complete!');
    window.location.href = './risk.html';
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

// ── PDF EXPORT ──
function exportPDF() {
  const patient = state.patient;
  const meds    = getAllMeds();
  const an      = state.analysis;
  if (!patient) { toast('No patient data to export!'); return; }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210, M = 18;
    let y = 20;

    const CLR = {
      safe: [30, 132, 73], caution: [183, 119, 13], dangerous: [146, 43, 33],
      blue: [46, 123, 196], gray: [107, 114, 128], dark: [17, 24, 39],
    };

    const addText = (text, x, yPos, size, color = CLR.dark, style = 'normal') => {
      doc.setFontSize(size); doc.setFont('helvetica', style); doc.setTextColor(...color); doc.text(text, x, yPos);
    };

    // Header
    doc.setFillColor(46, 123, 196); doc.rect(0, 0, W, 28, 'F');
    addText('MediSignal', M, 11, 18, [255,255,255], 'bold');
    addText('Medication Safety Report', M, 19, 9, [200,220,255]);
    doc.setFontSize(8); doc.setTextColor(200,220,255);
    doc.text(`Generated: ${new Date().toLocaleString()}`, W - M, 23, { align: 'right' });
    y = 38;

    // Patient
    addText('Patient Information', M, y, 13, CLR.dark, 'bold'); y += 7;
    doc.setDrawColor(230,230,230); doc.line(M, y, W - M, y); y += 5;
    addText(`Name: ${patient.name}`, M, y, 10); y += 6;
    addText(`Age Range: ${AGE_LABELS[patient.age] || patient.age || '—'}`, M, y, 10); y += 6;
    addText(`Patient ID: ****${String(patient.id || '').slice(-2)}`, M, y, 10, CLR.gray); y += 6;
    addText(`Allergies: ${state.allergies.join(', ') || 'None'}`, M, y, 10); y += 6;
    addText(`Conditions: ${state.conditions.join(', ') || 'None'}`, M, y, 10); y += 6;
    const ls = Object.entries(state.lifestyle).filter(([,v]) => v).map(([k]) => LIFESTYLE_LABELS[k] || k);
    addText(`Lifestyle: ${ls.join(', ') || 'None'}`, M, y, 10); y += 10;

    // Risk
    if (an) {
      const risk = an.overall_risk || 'safe';
      const col = risk === 'dangerous' ? CLR.dangerous : risk === 'caution' ? CLR.caution : CLR.safe;
      const label = { safe: 'ALL CLEAR', caution: 'CAUTION', dangerous: 'ACTION NEEDED' }[risk];
      doc.setFillColor(...col); doc.roundedRect(M, y, W - M * 2, 22, 3, 3, 'F');
      addText(label, M + 5, y + 8, 13, [255,255,255], 'bold');
      const short = an.summary?.length > 80 ? an.summary.substring(0, 80) + '…' : (an.summary || '');
      addText(short, M + 5, y + 16, 9, [255,255,255]);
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
        const d = [m.strength, m.dose, m.frequency, m.when].filter(Boolean).join('  ·  ');
        if (d) { addText(d, M + 5, y, 9, CLR.gray); y += 5; }
        if (m.warnings?.length) { addText(`⚠️ ${m.warnings.join(' · ')}`, M + 5, y, 9, CLR.caution); y += 5; }
        y += 3;
      });
      y += 5;
    }

    // Interactions
    const ints = an?.interactions || [];
    if (ints.length) {
      if (y > 240) { doc.addPage(); y = 20; }
      addText('Drug Interactions', M, y, 13, CLR.dark, 'bold'); y += 7;
      doc.line(M, y, W - M, y); y += 5;
      ints.forEach(it => {
        if (y > 270) { doc.addPage(); y = 20; }
        const col = it.severity === 'dangerous' ? CLR.dangerous : it.severity === 'caution' ? CLR.caution : CLR.safe;
        addText(`${it.drug1} + ${it.drug2}`, M, y, 10, col, 'bold'); y += 5;
        const desc = it.description?.length > 100 ? it.description.substring(0, 100) + '…' : (it.description || '');
        addText(desc, M + 5, y, 9, CLR.gray); y += 7;
      });
    }

    // Footer
    for (let p = 1; p <= doc.internal.getNumberOfPages(); p++) {
      doc.setPage(p); doc.setFontSize(8); doc.setTextColor(...CLR.gray);
      doc.text('MediSignal — Not a substitute for professional medical advice.', M, 290, { maxWidth: W - M * 2 });
    }

    doc.save(`MediSignal_${patient.name.replace(/\s+/g,'_')}_${new Date().toISOString().slice(0,10)}.pdf`);
    toast('📄 PDF exported!');
  } catch (e) {
    console.error(e);
    toast('❌ PDF export failed.');
  }
}
