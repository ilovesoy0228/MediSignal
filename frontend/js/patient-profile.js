// ── PROFILE PAGE ──

let nameEditing = false;
let editMode    = { allergy: false, cond: false, life: false };

function renderProfile() {
  const p = state.patient;
  $('profile-avatar').textContent = initials(p.name);
  $('profile-name').value         = p.name;
  $('profile-age').textContent    = '🎂 Age ' + (AGE_LABELS[p.age] || p.age || '—');
  renderSidebarPid();
  renderAllergyChips();
  renderCondChips();
  renderLifeChips();
  renderRxHistory();

  document.querySelectorAll('.lifestyle-btn').forEach(btn => {
    btn.classList.toggle('active', !!state.lifestyle[btn.dataset.lk]);
  });
}

// ── NAME EDIT ──
function toggleNameEdit() {
  const inp = $('profile-name');
  const btn = $('name-edit-btn');

  if (!nameEditing) {
    inp.removeAttribute('readonly');
    inp.classList.add('editing');
    inp.focus(); inp.select();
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

  $('user-avatar').textContent    = initials(name);
  $('user-name').textContent      = name;
  $('profile-avatar').textContent = initials(name);
  toast('✅ Name updated!');
}

// ── HEALTH SECTIONS ──
function toggleEdit(type) {
  editMode[type] = !editMode[type];
  const active   = editMode[type];

  if (type === 'allergy') {
    $('allergy-edit-row').style.display = active ? 'block' : 'none';
    $('allergy-edit-btn').textContent   = active ? 'Done' : 'Edit';
    renderAllergyChips();
  }
  if (type === 'cond') {
    $('cond-edit-row').style.display = active ? 'block' : 'none';
    $('cond-edit-btn').textContent   = active ? 'Done' : 'Edit';
    renderCondChips();
  }
  if (type === 'life') {
    $('life-edit-row').style.display = active ? 'block' : 'none';
    $('life-edit-btn').textContent   = active ? 'Done' : 'Edit';
    if (!active) HealthDB.setLifestyle(state.lifestyle);
    renderLifeChips();
  }
}

function addItem(type) {
  const isAllergy = type === 'allergy';
  const input = $(isAllergy ? 'allergy-input' : 'cond-input');
  const arr   = isAllergy ? state.allergies : state.conditions;
  const val   = titleCase(input.value.trim());
  if (!val) return;
  if (arr.includes(val)) { toast('Already added!'); return; }
  arr.push(val);
  if (isAllergy) HealthDB.setAllergies(arr);
  else           HealthDB.setConditions(arr);
  input.value = '';
  isAllergy ? renderAllergyChips() : renderCondChips();
}

function removeAllergy(i) { state.allergies.splice(i, 1); HealthDB.setAllergies(state.allergies); renderAllergyChips(); }
function removeCond(i)    { state.conditions.splice(i, 1); HealthDB.setConditions(state.conditions); renderCondChips(); }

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
  const el     = $('life-chips');
  const active = Object.entries(state.lifestyle).filter(([,v]) => v).map(([k]) => LIFESTYLE_LABELS[k] || k);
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
function renderRxHistory() {
  const el = $('rx-history');
  if (!state.prescriptions.length) {
    el.innerHTML = '<div class="empty-state"><span class="empty-icon">📋</span><p>No prescriptions yet</p></div>';
    return;
  }
  el.innerHTML = [...state.prescriptions].reverse().map(rx => {
    const meds     = rx.medications?.length ? rx.medications : (rx.drugs || []).map(d => ({ name: d }));
    const drugChips = meds.map(m => rxChip(m.name)).join('');
    return `
      <div class="rx-item">
        <div class="rx-hospital">🏥 ${normalizeHospital(rx.hospital)}</div>
        <div class="rx-date">${fmtDate(rx.date)}</div>
        <div class="rx-drugs">${drugChips}</div>
      </div>`;
  }).join('');
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  if (!initShared()) return;
  renderProfile();

  $('allergy-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addItem('allergy'); } });
  $('cond-input').addEventListener('keydown',    e => { if (e.key === 'Enter') { e.preventDefault(); addItem('cond'); } });
});
