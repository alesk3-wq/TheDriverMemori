import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const KEY = 'garagem60.ranking';
let db = null, fs = null;

export const ready = (async () => {
  if (!firebaseConfig) return;
  try {
    const app = await import(SDK + 'firebase-app.js');
    fs = await import(SDK + 'firebase-firestore.js');
    db = fs.getFirestore(app.initializeApp(firebaseConfig));
  } catch (e) { console.warn('Firebase indisponível, usando ranking local', e); db = null; }
})();

export const isOnline = () => !!db;

function localAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

// Melhor tempo de cada nome, do mais rápido ao mais lento
function best(rows, n) {
  const m = new Map();
  for (const r of rows) {
    const k = r.name.toLowerCase();
    if (!m.has(k) || r.time < m.get(k).time) m.set(k, r);
  }
  return [...m.values()].sort((a, b) => a.time - b.time).slice(0, n);
}

export async function top(n = 10) {
  await ready;
  if (db) {
    try {
      const q = fs.query(fs.collection(db, 'ranking'), fs.orderBy('time'), fs.limit(100));
      const snap = await fs.getDocs(q);
      return best(snap.docs.map(d => d.data()), n);
    } catch (e) { console.warn(e); }
  }
  return best(localAll(), n);
}

export async function submit(name, time, input = 'teclado') {
  await ready;
  time = Math.round(time * 100) / 100;
  if (db) {
    try {
      await fs.addDoc(fs.collection(db, 'ranking'), { name, time, input, createdAt: fs.serverTimestamp() });
      return;
    } catch (e) { console.warn(e); }
  }
  const all = localAll();
  all.push({ name, time, input });
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(-200))); } catch {}
}
