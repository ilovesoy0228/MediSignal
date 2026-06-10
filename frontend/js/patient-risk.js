// ── RISK PAGE ──

function riskItemCard(severity, title, desc) {
  return `<div class="drug-card drug-card-${severity}"><div class="drug-name">${title}</div><div class="drug-desc">${desc}</div></div>`;
}

function renderRisk() {
  const meds = getAllMeds();
  const an   = state.analysis;
  const ts   = state.analysisTs;

  $('risk-banner-wrap').innerHTML = riskBannerHTML(an, 'Add medications and save to see your risk report.');
  $('risk-last-checked').textContent = ts
    ? `Last checked: ${fmtDate(ts)} at ${fmtTime(ts)}`
    : 'Analysis not run yet';

  if (!meds.length) {
    $('risk-high').innerHTML    = riskItemCard('safe', 'No medications added yet', '');
    $('risk-caution').innerHTML = riskItemCard('safe', 'Add meds to check', '');
    $('risk-safe').innerHTML    = riskItemCard('safe', 'Add meds to check', '');
    return;
  }

  const interactions = an?.interactions || [];
  const high         = interactions.filter(i => i.severity === 'dangerous');
  const caution      = interactions.filter(i => i.severity === 'caution');
  const riskyNames   = new Set();
  interactions.forEach(i => { riskyNames.add(normalizeDrug(i.drug1)); riskyNames.add(normalizeDrug(i.drug2)); });
  const safeMeds = meds.filter(m => !riskyNames.has(normalizeDrug(m.name)));

  $('risk-high').innerHTML = high.length
    ? high.map(i => riskItemCard('dangerous', `${i.drug1} + ${i.drug2}`, i.description)).join('')
    : riskItemCard('safe', 'No high-risk interactions 🎉', 'No dangerous combinations found.');

  $('risk-caution').innerHTML = caution.length
    ? caution.map(i => riskItemCard('caution', `${i.drug1} + ${i.drug2}`, i.description)).join('')
    : riskItemCard('safe', 'No caution items', 'No moderate interactions to flag.');

  $('risk-safe').innerHTML = safeMeds.length
    ? safeMeds.map(m => riskItemCard('safe', `💊 ${m.name}`, 'No interactions detected with your other medications.')).join('')
    : riskItemCard('safe', 'All accounted for above', 'All medications appear in the sections above.');
}

async function rerunAnalysis() {
  const meds = getAllMeds();
  if (!meds.length) { toast('Add medications first!'); return; }
  await analyzeAll(meds);
}

document.addEventListener('DOMContentLoaded', () => {
  if (!initShared()) return;
  renderRisk();
});
