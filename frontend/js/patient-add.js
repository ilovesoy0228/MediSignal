// ── ADD MEDS PAGE ──

const DEMO_MEDS = [
  { name: 'Amoxicillin', strength: '500 mg', dose: '1 capsule', frequency: '3 times/day', when: 'After meals', quantity: '15 capsules', duration: '5 days', instructions: 'Finish the full course.', source: 'scan' },
  { name: 'Ibuprofen',   strength: '200 mg', dose: '2 tablets', frequency: 'As needed',   when: 'After meals', quantity: '10 tablets', duration: '3 days', instructions: 'Avoid on an empty stomach.', source: 'scan' },
];

let uploadedFile   = null;
let draftMeds      = [];
let editingDraftIdx = null;

// ── FILE UPLOAD ──
function handleFile(file) {
  uploadedFile = file;
  $('file-name').textContent      = file.name;
  $('file-success').style.display = 'flex';
  $('scan-btn').disabled          = false;
  $('progress-bar').style.display = 'block';
  setTimeout(() => { $('progress-fill').style.width = '100%'; }, 50);
}

function clearFile() {
  uploadedFile                    = null;
  $('file-input').value           = '';
  $('file-success').style.display = 'none';
  $('ocr-result').style.display   = 'none';
  $('scan-btn').disabled          = true;
  $('progress-bar').style.display = 'none';
  $('progress-fill').style.width  = '0';
}

async function runOCR() {
  if (!uploadedFile) { toast('Upload a prescription first!'); return; }
  const btn = $('scan-btn');
  btn.disabled    = true;
  btn.textContent = '⏳ Scanning…';

  try {
    let meds = [];
    try {
      const data = await apiOCR(uploadedFile);
      if (Array.isArray(data.medications)) meds = data.medications;
      else if (Array.isArray(data.drugs))  meds = data.drugs.map(d => typeof d === 'string' ? { name: d, source: 'scan' } : d);
    } catch (e) {
      console.warn('OCR API failed, using demo:', e);
      meds = DEMO_MEDS.map(m => ({ ...m }));
      toast('Demo: loaded sample prescription!');
    }

    if (!meds.length) { meds = DEMO_MEDS.map(m => ({ ...m })); toast('Demo: loaded sample prescription!'); }

    meds = meds.map(m => ({
      name:         titleCase(m.name || m.drug || ''),
      strength:     m.strength || m.dosage || '',
      dose:         m.dose || m.amount || m.sig || '',
      frequency:    m.frequency || m.freq || '',
      when:         m.when || m.timing || '',
      quantity:     m.quantity || m.qty || '',
      duration:     m.duration || '',
      instructions: m.instructions || m.note || '',
      source: 'scan',
    })).filter(m => m.name);

    meds.forEach(m => addDraftMed(m));
    renderOCRTags();
    toast(`✨ ${meds.length} medication(s) extracted! Review below.`);
  } finally {
    btn.disabled    = false;
    btn.textContent = '🔍 Scan it!';
  }
}

function renderOCRTags() {
  if (!draftMeds.length) { $('ocr-result').style.display = 'none'; return; }
  $('ocr-result').style.display = 'block';
  $('ocr-tags').innerHTML = draftMeds.map(m => `<span class="chip chip-blue">${m.name}</span>`).join('');
}

// ── MANUAL ENTRY ──
function getFormData(source = 'manual') {
  return {
    name:         titleCase($('m-name').value),
    strength:     $('m-strength').value.trim(),
    dose:         $('m-dose').value.trim(),
    frequency:    $('m-freq').value.trim(),
    when:         $('m-when').value.trim(),
    quantity:     $('m-qty').value.trim(),
    duration:     $('m-duration').value.trim(),
    instructions: $('m-instr').value.trim(),
    source,
  };
}

function resetForm() {
  ['m-name','m-strength','m-dose','m-freq','m-when','m-qty','m-duration','m-instr'].forEach(id => $(id).value = '');
  editingDraftIdx = null;
  $('manual-add-btn').textContent = '+ Add medication';
}

function addManualMed() {
  const existing = editingDraftIdx !== null ? draftMeds[editingDraftIdx] : null;
  const med      = getFormData(existing?.source || 'manual');
  if (!med.name) { toast('Enter a medication name!'); $('m-name').focus(); return; }

  if (editingDraftIdx !== null) {
    draftMeds[editingDraftIdx] = med;
    renderDraft(); resetForm();
    toast('✅ Updated!');
    return;
  }
  addDraftMed(med);
  resetForm();
  toast('✅ Added to draft!');
}

function addDraftMed(med) {
  if (!med.name) return;
  const key    = normalizeDrug(med.name);
  const dupIdx = draftMeds.findIndex(m => normalizeDrug(m.name) === key);
  if (dupIdx >= 0) draftMeds[dupIdx] = med;
  else             draftMeds.push(med);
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
  editingDraftIdx         = i;
  $('m-name').value       = m.name        || '';
  $('m-strength').value   = m.strength    || '';
  $('m-dose').value       = m.dose        || '';
  $('m-freq').value       = m.frequency   || '';
  $('m-when').value       = m.when        || '';
  $('m-qty').value        = m.quantity    || '';
  $('m-duration').value   = m.duration    || '';
  $('m-instr').value      = m.instructions|| '';
  $('manual-add-btn').textContent = 'Save changes';
  $('m-name').focus();
  toast('Loaded for editing!');
}

function renderDraft() {
  const section = $('draft-section');
  if (!draftMeds.length) { section.style.display = 'none'; return; }

  section.style.display = 'block';
  $('draft-count').textContent   = `${draftMeds.length} medication${draftMeds.length !== 1 ? 's' : ''}`;
  $('save-rx-btn').textContent   = `✅ Save ${draftMeds.length} medication${draftMeds.length !== 1 ? 's' : ''} to record`;

  $('draft-meds').innerHTML = draftMeds.map((m, i) => `
    <div class="med-detail-card">
      <div class="med-detail-head">
        <div>
          <div class="med-detail-title">💊 ${m.name}</div>
          <div class="med-detail-sub">${m.source === 'scan' ? 'From scan' : 'Manual'}${editingDraftIdx === i ? ' · Editing now' : ''}</div>
        </div>
        <div style="display:flex;gap:5px">
          <button class="btn btn-ghost btn-sm" onclick="editDraftMed(${i})">${editingDraftIdx === i ? 'Editing' : 'Edit'}</button>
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
    </div>`).join('');

  renderOCRTags();
}

async function saveRx() {
  if (!draftMeds.length) { toast('Add at least one medication!'); return; }

  const rx = {
    id:          Date.now(),
    hospital:    normalizeHospital($('hospital-input').value),
    date:        new Date().toISOString(),
    medications: draftMeds.map(m => ({ ...m })),
  };

  state.prescriptions.push(rx);
  RxDB.setAll(state.prescriptions);
  toast(`✅ ${draftMeds.length} medication(s) saved!`);

  draftMeds      = [];
  editingDraftIdx = null;
  renderDraft();
  renderOCRTags();
  resetForm();
  $('hospital-input').value = '';
  clearFile();

  await analyzeAll(getAllMeds()); // redirects to risk.html when done
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  if (!initShared()) return;

  $('file-input').addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

  const zone = $('drop-zone');
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('over');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });

  $('m-name').addEventListener('keydown', e => { if (e.key === 'Enter') addManualMed(); });
});
