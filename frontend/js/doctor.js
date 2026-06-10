// ── DOCTOR PORTAL LOGIC ──

let docData = null;

function initDoctor() {
  // Try session storage first (passed from landing page)
  const stored = sessionStorage.getItem('doc_data');
  if (stored) {
    try {
      docData = JSON.parse(stored);
      sessionStorage.removeItem('doc_data');
      showDoctorDashboard();
      return;
    } catch (e) { /* fall through */ }
  }

  // Show login form
  $('doc-login').style.display = 'flex';
  $('doc-dashboard').style.display = 'none';
  $('doc-pid').focus();
}

function doctorLookupAndRender() {
  const pid = $('doc-pid').value.trim();
  $('doc-err').classList.remove('show');
  if (!pid) { toast('Enter a patient ID!'); return; }

  const data = doctorLookup(pid);
  if (!data) { $('doc-err').classList.add('show'); return; }

  docData = data;
  showDoctorDashboard();
}

function showDoctorDashboard() {
  $('doc-login').style.display = 'none';
  $('doc-dashboard').style.display = 'flex';

  renderDocHeader();
  renderDocOverview();
  renderDocMedications();
  renderDocInteractions();
  renderDocHistory();
}

function exitDoctor() {
  docData = null;
  $('doc-login').style.display = 'flex';
  $('doc-dashboard').style.display = 'none';
  $('doc-pid').value = '';
  $('doc-err').classList.remove('show');
}

// ── NAVIGATION ──
const DOC_PAGE_TITLES = {
  overview:     'Patient Overview',
  medications:  'Medications',
  interactions: 'Interactions',
  history:      'Prescription History',
};

function docNavTo(section) {
  document.querySelectorAll('#doc-dashboard .app-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('#doc-dashboard .nav-item').forEach(n => n.classList.remove('active'));
  $(`doc-section-${section}`)?.classList.add('active');
  document.querySelector(`[data-section="${section}"]`)?.classList.add('active');
  $('doc-page-title').textContent = DOC_PAGE_TITLES[section] || section;
}

// ── HEADER ──
function renderDocHeader() {
  const { patient } = docData;
  const ini = initials(patient.name);
  $('doc-patient-avatar').textContent = ini;
  $('doc-patient-name').textContent = patient.name;
  $('doc-patient-id').textContent = `ID: ${patient.id}`;

  const an = docData.analysis;
  const risk = an?.overall_risk;
  const badge = $('doc-readonly-badge');
  if (risk) {
    badge.textContent = risk === 'dangerous' ? '🔴 Danger' : risk === 'caution' ? '🟡 Caution' : '🟢 Safe';
    badge.className = `badge badge-${risk}`;
  }
}

// ── OVERVIEW ──
function renderDocOverview() {
  const { patient, prescriptions, analysis, allergies, conditions, lifestyle } = docData;

  // Hero
  const ini = initials(patient.name);
  $('doc-hero-avatar').textContent = ini;
  $('doc-hero-name').textContent = patient.name;
  $('doc-hero-id').textContent = `Patient ID: ${patient.id}`;

  const an = analysis;
  const risk = an?.overall_risk;
  if (risk) {
    $('doc-risk-badge-hero').innerHTML = `<span class="badge badge-${risk}" style="font-size:13px;padding:7px 16px">${risk === 'dangerous' ? '🔴 Danger' : risk === 'caution' ? '🟡 Caution' : '🟢 Safe'}</span>`;
  }

  // Stats
  const allMeds = getAllDocMeds(prescriptions);
  const alertCount = an?.interactions?.filter(i => i.severity === 'dangerous').length || 0;
  $('doc-stat-meds').textContent = allMeds.length;
  $('doc-stat-rx').textContent = prescriptions.length;
  $('doc-stat-alerts').textContent = alertCount;
  const alertCard = $('doc-stat-alert-card');
  alertCard.className = 'stat-card' + (alertCount > 0 ? ' stat-danger' : '');

  // Risk banner
  $('doc-risk-banner').innerHTML = riskBannerHTML(an, 'No analysis data available for this patient.');

  // Patient info
  $('doc-p-age').textContent = AGE_LABELS[patient.age] || patient.age || '—';
  $('doc-p-allergies').textContent = allergies.join(', ') || 'None';
  $('doc-p-conditions').textContent = conditions.join(', ') || 'None';
  const activeLifestyle = Object.entries(lifestyle || {}).filter(([, v]) => v).map(([k]) => LIFESTYLE_LABELS[k] || k);
  $('doc-p-lifestyle').textContent = activeLifestyle.join(', ') || 'None';
}

// ── MEDICATIONS ──
function getAllDocMeds(prescriptions) {
  const map = new Map();
  prescriptions.forEach(rx => {
    const meds = rx.medications?.length ? rx.medications : (rx.drugs || []).map(d => ({ name: d }));
    meds.forEach(m => {
      const key = normalizeDrug(m.name);
      if (key) map.set(key, { ...m, hospital: rx.hospital });
    });
  });
  return Array.from(map.values());
}

function renderDocMedications() {
  const { prescriptions, analysis } = docData;
  const meds = getAllDocMeds(prescriptions);
  const an = analysis;
  const el = $('doc-meds-list');

  if (!meds.length) {
    el.innerHTML = '<div class="empty-state"><span class="empty-icon">💊</span><p>No medications on file</p></div>';
    return;
  }

  const cards = an?.drugs?.length
    ? an.drugs.map(d => {
        const sev = docRiskForDrug(d.name, an);
        return drugCardHTML(d, sev);
      }).join('')
    : meds.map(m => {
        const merged = mergeKnowledge(m);
        return drugCardHTML(merged, 'safe');
      }).join('');

  el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px">${cards}</div>`;
}

function docRiskForDrug(name, an) {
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

// ── INTERACTIONS ──
function renderDocInteractions() {
  const an = docData.analysis;
  $('doc-risk-banner-2').innerHTML = riskBannerHTML(an, 'No analysis data available.');

  const el = $('doc-int-list');
  const interactions = an?.interactions || [];

  if (!interactions.length) {
    el.innerHTML = '<div class="int-card int-card-safe"><div class="int-dot"></div><div><div class="int-pair">🟢 No interactions found!</div><div class="int-desc">No dangerous or cautionary interactions were detected.</div></div></div>';
    return;
  }

  el.innerHTML = interactions.map(intCardHTML).join('');
}

// ── HISTORY ──
function renderDocHistory() {
  const { prescriptions } = docData;
  const el = $('doc-rx-list');

  if (!prescriptions.length) {
    el.innerHTML = '<div class="empty-state"><span class="empty-icon">📅</span><p>No prescription history</p></div>';
    return;
  }

  el.innerHTML = [...prescriptions].reverse().map(rx => {
    const meds = rx.medications?.length ? rx.medications : (rx.drugs || []).map(d => ({ name: d }));
    const medDetails = meds.map(m => {
      const parts = [m.strength, m.dose, m.frequency, m.when].filter(Boolean).join(' · ');
      return `
        <div class="med-detail-card">
          <div class="med-detail-head">
            <div>
              <div class="med-detail-title">${m.name}</div>
              ${parts ? `<div class="med-detail-sub">${parts}</div>` : ''}
            </div>
          </div>
          <div class="med-grid">
            <div class="med-field"><div class="med-field-label">Quantity</div><div class="med-field-value">${m.quantity || '—'}</div></div>
            <div class="med-field"><div class="med-field-label">Duration</div><div class="med-field-value">${m.duration || '—'}</div></div>
            <div class="med-field"><div class="med-field-label">Source</div><div class="med-field-value">${m.source === 'scan' ? '📄 Scan' : '✏️ Manual'}</div></div>
          </div>
          ${m.instructions ? `<div class="med-instructions">${m.instructions}</div>` : ''}
        </div>`;
    }).join('');

    return `
      <div class="card" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
          <div>
            <div class="rx-hospital">🏥 ${normalizeHospital(rx.hospital)}</div>
            <div class="rx-date">${fmtDate(rx.date)}</div>
          </div>
          <span class="badge badge-blue">${meds.length} med${meds.length !== 1 ? 's' : ''}</span>
        </div>
        ${medDetails}
      </div>`;
  }).join('');
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  initDoctor();
  $('doc-pid')?.addEventListener('keydown', e => { if (e.key === 'Enter') doctorLookupAndRender(); });
});
