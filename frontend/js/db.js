// ── DATA PERSISTENCE (localStorage) ──

const DB = {
  _prefix: 'ms_',

  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(this._prefix + key);
      return v ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },

  set(key, value) {
    try { localStorage.setItem(this._prefix + key, JSON.stringify(value)); }
    catch (e) { console.error('DB.set failed:', e); }
  },

  remove(key) { localStorage.removeItem(this._prefix + key); },
};

const PatientDB = {
  get()      { return DB.get('patient'); },
  set(data)  { DB.set('patient', data); },
  clear()    { DB.remove('patient'); },
};

const RxDB = {
  getAll()     { return DB.get('prescriptions', []); },
  setAll(arr)  { DB.set('prescriptions', arr); },
  clear()      { DB.remove('prescriptions'); },
};

const AnalysisDB = {
  get()       { return DB.get('analysis'); },
  getTs()     { return DB.get('analysis_ts'); },
  set(data)   { DB.set('analysis', data); DB.set('analysis_ts', new Date().toISOString()); },
  clear()     { DB.remove('analysis'); DB.remove('analysis_ts'); },
};

const HealthDB = {
  getAllergies()      { return DB.get('allergies', []); },
  setAllergies(arr)  { DB.set('allergies', arr); },
  getConditions()    { return DB.get('conditions', []); },
  setConditions(arr) { DB.set('conditions', arr); },
  getLifestyle()     { return DB.get('lifestyle', {}); },
  setLifestyle(obj)  { DB.set('lifestyle', obj); },
};

function doctorLookup(patientId) {
  const patient = PatientDB.get();
  if (!patient || patient.id !== String(patientId).trim()) return null;
  return {
    patient,
    prescriptions: RxDB.getAll(),
    analysis:      AnalysisDB.get(),
    allergies:     HealthDB.getAllergies(),
    conditions:    HealthDB.getConditions(),
    lifestyle:     HealthDB.getLifestyle(),
  };
}
