// ── HOME PAGE ──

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

function renderHome() {
  const meds = getAllMeds();
  const an   = state.analysis;
  const p    = state.patient;

  $('home-greeting').textContent = `${greeting()}, ${p.name.split(' ')[0]}! 👋`;

  if (!meds.length) {
    setTrafficLights(null, 'tl-red', 'tl-yel', 'tl-grn');
    $('tl-label').textContent = 'STATUS';
    $('tl-title').textContent = 'Add your first medication';
    $('tl-sub').textContent   = 'Use "Add Meds" to upload a prescription or enter manually.';
    $('home-risk-banner').innerHTML = '';
    $('home-meds').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <span class="empty-icon">💊</span>
        <p>No medications yet</p>
        <a href="./add.html" class="btn btn-primary">+ Add medications</a>
      </div>`;
    $('home-int-wrap').style.display = 'none';
    return;
  }

  const risk = an?.overall_risk || null;
  setTrafficLights(risk || 'pending', 'tl-red', 'tl-yel', 'tl-grn');

  const labelMap = { safe: 'ALL CLEAR 🎉', caution: 'CAUTION ⚠️', dangerous: 'DANGER ⛔' };
  const titleMap = { safe: 'No dangerous interactions!', caution: 'Something to watch out for', dangerous: 'Talk to your doctor!' };
  const subMap   = { safe: 'Your meds look good together.', caution: 'A moderate interaction was found.', dangerous: 'A risky combination was detected.' };

  if (!an) {
    $('tl-label').textContent = 'STATUS';
    $('tl-title').textContent = 'Analysis pending';
    $('tl-sub').textContent   = 'Save a prescription to check interactions.';
  } else {
    $('tl-label').textContent = labelMap[risk] || 'STATUS';
    $('tl-title').textContent = titleMap[risk] || '';
    const ts = state.analysisTs ? ` · Checked ${fmtTime(state.analysisTs)}` : '';
    $('tl-sub').textContent   = (subMap[risk] || '') + ts;
  }

  $('home-risk-banner').innerHTML = riskBannerHTML(an);

  $('home-meds').innerHTML = meds.map(raw => {
    const m   = mergeKnowledge(raw);
    const sev = riskForDrug(m.name, an);
    return drugCardHTML(m, sev);
  }).join('');

  if (an?.interactions?.length) {
    $('home-int-wrap').style.display = 'block';
    $('home-int-list').innerHTML = an.interactions.map(intCardHTML).join('');
  } else {
    $('home-int-wrap').style.display = 'none';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!initShared()) return;
  renderHome();
});
