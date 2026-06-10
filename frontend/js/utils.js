// ── SHARED UTILITIES ──

function $(id) { return document.getElementById(id); }

function toast(msg, dur = 3000) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

function genID() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function initials(name) {
  return (name || '?')
    .split(' ')
    .map(w => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function maskID(id) {
  return id ? Array.from(String(id), () => '•').join('') : '••••••';
}

function titleCase(s) {
  s = String(s || '').trim();
  return s ? s.split(' ').map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(' ') : '';
}

function normalizeDrug(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeHospital(name) {
  const v = String(name || '').trim();
  if (!v || v.toLowerCase() === 'unknown source' || v.toLowerCase() === 'unknown') return 'UCSI Hospital';
  return v;
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const AGE_LABELS = { teen: '12–17', adult: '18–64', senior: '65+' };
const LIFESTYLE_LABELS = {
  sleep: 'Sleep deprived',
  caffeine: 'Caffeine',
  alcohol: 'Alcohol',
  pregnant: 'Pregnant',
  elderly: 'Age 65+',
};

const MED_KNOWLEDGE = {
  amoxicillin: { description: 'An antibiotic that fights bacterial infections. Finish the full course!', warnings: ['Complete the full course — stopping early can make bacteria resistant.'] },
  ibuprofen: { description: 'A pain reliever and anti-inflammatory for aches and fever.', warnings: ['Can irritate the stomach — take with food.', 'Use with care if you have kidney issues.'] },
  lisinopril: { description: 'A blood pressure medicine that helps relax your blood vessels.', warnings: ['May cause dizziness, especially when standing up quickly.'] },
  aspirin: { description: 'Reduces pain and acts as a mild blood thinner.', warnings: ['Can raise bleeding risk — especially with other blood thinners.'] },
  warfarin: { description: 'A blood thinner that prevents dangerous clots.', warnings: ['Bleeding risk goes up with certain combinations.'] },
  paracetamol: { description: 'A gentle pain and fever medicine (also called acetaminophen).', warnings: ["Don't exceed the daily limit."] },
  acetaminophen: { description: 'A gentle pain and fever medicine (also called paracetamol).', warnings: ["Don't exceed the daily limit."] },
  cetirizine: { description: 'An allergy medicine — it can cause drowsiness in some people.', warnings: ['May make you sleepy — take care when driving.'] },
  diphenhydramine: { description: 'An allergy medicine that commonly causes sleepiness.', warnings: ['Avoid mixing with alcohol — extra sleepiness risk.'] },
  pseudoephedrine: { description: 'A decongestant for a blocked nose.', warnings: ['May cause jitteriness or a fast heartbeat.'] },
  metformin: { description: 'A diabetes medicine that helps keep blood sugar in check.', warnings: ['Take with food if it upsets your stomach.'] },
};

function mergeKnowledge(med) {
  const k = MED_KNOWLEDGE[normalizeDrug(med.name)] || {};
  return { ...med, description: k.description || 'Medication from your prescription.', warnings: k.warnings || [] };
}

const INTERACTION_RULES = [
  { a: 'ibuprofen', b: 'warfarin', severity: 'dangerous', description: 'This combo can significantly increase bleeding risk — not safe to mix!' },
  { a: 'aspirin', b: 'warfarin', severity: 'dangerous', description: 'Both thin the blood — together they greatly increase bleeding risk.' },
  { a: 'ibuprofen', b: 'lisinopril', severity: 'caution', description: 'Ibuprofen can reduce how well Lisinopril controls blood pressure and stress the kidneys.' },
  { a: 'cetirizine', b: 'diphenhydramine', severity: 'caution', description: 'Both cause drowsiness — together they may knock you out!' },
  { a: 'diphenhydramine', b: 'alcohol', severity: 'dangerous', description: 'Alcohol + this antihistamine can cause severe sleepiness and poor coordination.' },
  { a: 'cetirizine', b: 'alcohol', severity: 'caution', description: 'Alcohol may increase drowsiness from this allergy med.' },
  { a: 'pseudoephedrine', b: 'caffeine', severity: 'caution', description: 'Together these can make your heart race and cause jitteriness.' },
  { a: 'ibuprofen', b: 'pregnant', severity: 'dangerous', description: 'This pain medicine can be unsafe in pregnancy — check with your doctor first.' },
  { a: 'metformin', b: 'alcohol', severity: 'caution', description: 'Alcohol can make side effects worse and mess with blood sugar control.' },
  { a: 'lisinopril', b: 'pregnant', severity: 'dangerous', description: 'This blood pressure medicine can be unsafe during pregnancy.' },
];

function localAnalyze(medObjects, allergies, conditions, lifestyle) {
  const meds = medObjects.map(m => mergeKnowledge(m));
  const interactions = [];

  for (let i = 0; i < meds.length; i++) {
    for (let j = i + 1; j < meds.length; j++) {
      const a = normalizeDrug(meds[i].name), b = normalizeDrug(meds[j].name);
      const rule = INTERACTION_RULES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
      if (rule) interactions.push({ drug1: meds[i].name, drug2: meds[j].name, severity: rule.severity, description: rule.description });
    }
  }

  Object.entries(lifestyle || {}).filter(([, v]) => v).forEach(([lk]) => {
    meds.forEach(m => {
      const mn = normalizeDrug(m.name);
      const rule = INTERACTION_RULES.find(r => (r.a === mn && r.b === lk) || (r.a === lk && r.b === mn));
      if (rule) interactions.push({ drug1: m.name, drug2: LIFESTYLE_LABELS[lk] || lk, severity: rule.severity, description: rule.description });
    });
  });

  if ((conditions || []).some(c => /kidney/i.test(c)) && meds.some(m => normalizeDrug(m.name) === 'ibuprofen')) {
    interactions.push({ drug1: 'Ibuprofen', drug2: 'Kidney condition', severity: 'dangerous', description: 'This medicine can be risky for people with kidney problems.' });
  }
  if ((allergies || []).some(a => /penicillin/i.test(a)) && meds.some(m => normalizeDrug(m.name) === 'amoxicillin')) {
    interactions.push({ drug1: 'Amoxicillin', drug2: 'Penicillin allergy', severity: 'dangerous', description: 'Amoxicillin may be unsafe if you have a penicillin allergy!' });
  }
  if (lifestyle?.sleep && meds.some(m => /diphenhydramine|cetirizine/i.test(m.name))) {
    interactions.push({ drug1: 'Sedating medication', drug2: 'Sleep deprivation', severity: 'caution', description: 'This may make daytime sleepiness and concentration worse.' });
  }

  const risk = interactions.some(i => i.severity === 'dangerous') ? 'dangerous' : interactions.some(i => i.severity === 'caution') ? 'caution' : 'safe';
  const summaries = {
    dangerous: "At least one risky combination needs a doctor's review — don't ignore this!",
    caution: 'Some combinations are okay but need monitoring — keep an eye on how you feel.',
    safe: 'No major red flags found! Still always good to check with your doctor.',
  };

  return {
    overall_risk: risk,
    summary: summaries[risk],
    drugs: meds.map(m => ({ name: m.name, description: m.description, warnings: m.warnings || [], strength: m.strength || '', dose: m.dose || '', frequency: m.frequency || '', when: m.when || '', quantity: m.quantity || '', instructions: m.instructions || '' })),
    interactions,
  };
}

function riskBannerHTML(analysis, emptyMsg = 'Add medications to check for interactions.') {
  if (!analysis) {
    return `<div class="risk-banner risk-banner-pending"><span class="risk-banner-icon">🚦</span><div><div class="risk-banner-label">pending</div><div class="risk-banner-title">Analysis needed</div><div class="risk-banner-body">${emptyMsg}</div></div></div>`;
  }
  const risk = analysis.overall_risk || 'safe';
  const map = {
    safe:      { icon: '🟢', cls: 'safe',      label: 'all clear',     title: 'No dangerous interactions!',   body: analysis.summary },
    caution:   { icon: '🟡', cls: 'caution',   label: 'caution',       title: 'Something to watch out for',  body: analysis.summary },
    dangerous: { icon: '🔴', cls: 'dangerous', label: 'action needed', title: 'Talk to your doctor!',         body: analysis.summary },
  };
  const { icon, cls, label, title, body } = map[risk] || map.safe;
  return `<div class="risk-banner risk-banner-${cls}"><span class="risk-banner-icon">${icon}</span><div><div class="risk-banner-label">${label}</div><div class="risk-banner-title">${title}</div><div class="risk-banner-body">${body}</div></div></div>`;
}

function setTrafficLights(risk, redId, yelId, grnId) {
  const red = $(redId), yel = $(yelId), grn = $(grnId);
  if (!red || !yel || !grn) return;

  const dim = { rd: '#2A0A08', yl: '#2A1E00', gn: '#081A0A' };
  const lit = {
    rd: { bg: '#FF3B2F', shadow: '0 0 14px 5px #FF3B2F, 0 0 28px 10px rgba(255,59,47,0.5)' },
    yl: { bg: '#FFD000', shadow: '0 0 14px 5px #FFD000, 0 0 28px 10px rgba(255,208,0,0.5)' },
    gn: { bg: '#00E64D', shadow: '0 0 14px 5px #00E64D, 0 0 28px 10px rgba(0,230,77,0.5)' },
  };

  red.style.background = dim.rd; red.style.boxShadow = 'none';
  yel.style.background = dim.yl; yel.style.boxShadow = 'none';
  grn.style.background = dim.gn; grn.style.boxShadow = 'none';

  if (!risk || risk === 'pending') { yel.style.background = lit.yl.bg; yel.style.boxShadow = lit.yl.shadow; return; }
  if (risk === 'dangerous') { red.style.background = lit.rd.bg; red.style.boxShadow = lit.rd.shadow; }
  else if (risk === 'caution') { yel.style.background = lit.yl.bg; yel.style.boxShadow = lit.yl.shadow; }
  else { grn.style.background = lit.gn.bg; grn.style.boxShadow = lit.gn.shadow; }
}

function drugCardHTML(m, severity = 'safe') {
  const extra = [m.strength, m.dose, m.frequency, m.when].filter(Boolean).join(' · ');
  return `
    <div class="drug-card drug-card-${severity}">
      <div class="drug-name">💊 ${m.name}</div>
      <div class="drug-desc">${m.description || ''}</div>
      ${extra ? `<div class="drug-meta">${extra}</div>` : ''}
      ${(m.warnings || []).map(w => `<span class="warning-tag">⚠️ ${w}</span>`).join('')}
    </div>`;
}

function intCardHTML(it) {
  const s = it.severity || 'caution';
  const labels = { safe: '🟢 Safe', caution: '🟡 Caution', dangerous: '🔴 Danger' };
  return `
    <div class="int-card int-card-${s}">
      <div class="int-dot"></div>
      <div>
        <div class="int-pair">${it.drug1} + ${it.drug2} <span class="badge badge-${s}">${labels[s]}</span></div>
        <div class="int-desc">${it.description}</div>
      </div>
    </div>`;
}

function rxChip(name) { return `<span class="chip chip-blue">${name}</span>`; }
