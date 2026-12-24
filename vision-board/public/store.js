// Keeps the board's data in this browser (localStorage). Nothing is sent to a server.
// It offers the small storage interface that index.html uses: collections, documents and pictures.
{
  const KEY = 'vision-board-v1';
  const COLLECTIONS = ['goals', 'days', 'reviews'];
  const empty = () => ({ goals: {}, days: {}, reviews: {}, images: {} });
  const read = () => {
    try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch { return empty(); }
  };
  let state = read();
  const listeners = [];

  const fire = name => listeners.filter(l => l.name === name).forEach(l => l.fn({
    docs: Object.entries(state[name]).map(([id, data]) => ({ id, exists: true, data: () => data })),
    metadata: { fromCache: false },
  }));

  // Throws if storage is full or blocked, so the page can tell the user. Memory changes only after a save works.
  const commit = (next, names) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    state = next;
    names.forEach(fire);
  };
  const change = (name, edit) => {
    const fresh = read();
    edit(fresh[name]);
    commit(fresh, [name]);
  };

  // First visit in this browser: start with the goals from goals.js. Never replaces goals that are already saved.
  if (!state.seeded) {
    if (!Object.keys(state.goals).length) state.goals = { ...window.starterGoals };
    state.seeded = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* shown for this visit only */ }
  }

  const db = {
    collection: name => ({
      onSnapshot(fn) { listeners.push({ name, fn }); setTimeout(() => fire(name)); },
    }),
    doc(path) {
      const [name, id] = path.split('/');
      return {
        set: async data => change(name, c => { c[id] = data; }),
        update: async data => change(name, c => {
          if (!c[id]) throw new Error('Not found');
          c[id] = { ...c[id], ...data };
        }),
        delete: async () => change(name, c => { delete c[id]; }),
      };
    },
  };

  const assets = {
    // Pictures are shrunk first, because browser storage is small.
    async upload(file) {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const id = 'p' + Date.now().toString(36);
      try { change('images', c => { c[id] = canvas.toDataURL('image/jpeg', 0.8); }); }
      catch { throw new Error('Not enough space in this browser for that picture.'); }
      return { id };
    },
  };

  window.board = {
    use: async name => ({ db, assets })[name] || null,
    image: id => {
      const src = state.images[id];
      return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src || '') ? src : '';
    },
    backup: () => JSON.stringify({ app: 'vision-board', version: 1, ...state }, null, 2),
    restore(text) {
      const data = JSON.parse(text);
      const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
      if (data.app !== 'vision-board' || !COLLECTIONS.every(n => isMap(data[n]))) throw new Error('That is not a vision board backup.');
      const next = { ...empty(), seeded: true };
      for (const n of [...COLLECTIONS, 'images'])
        for (const [id, v] of Object.entries(data[n] || {})) if (/^[\w-]+$/.test(id)) next[n][id] = v;
      commit(next, COLLECTIONS);
    },
  };

  addEventListener('storage', e => {
    if (e.key === KEY) { state = read(); COLLECTIONS.forEach(fire); }
  });
}
