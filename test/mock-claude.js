/* Simulação local de window.claude para testar src/app.html fora do claude.ai.
 * Base de dados em memória com a mesma forma que a app usa:
 *   db.collection(p).orderBy(f, dir).onSnapshot(cb, err)
 *   db.collection(p).add(data) / .doc(id).get/set/update/delete / .collection(sub)
 *   db.doc(p).get/set/update/delete / .collection(sub)
 * Os dados iniciais vêm de window.__FIXTURES (injetado por test/build.mjs).
 * Nada sai do navegador: recarregar a página repõe as fixtures.
 */
(function () {
  "use strict";
  const fixtures = window.__FIXTURES || {};
  const store = new Map();          // caminho da coleção -> Map(id -> dados)
  const listeners = new Map();      // caminho da coleção -> Set(fn)
  const uid = "u_teste_roberto";

  for (const [coll, docs] of Object.entries(fixtures.db || {})) {
    const m = new Map();
    for (const d of docs) { const { id, ...rest } = d; m.set(id, rest); }
    store.set(coll.replace("{uid}", uid), m);
  }
  window.__blobs = Object.assign({}, fixtures.blobs || {});

  const coll = (p) => { if (!store.has(p)) store.set(p, new Map()); return store.get(p); };
  const rid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function emit(p) {
    const ls = listeners.get(p); if (!ls) return;
    ls.forEach((fn) => setTimeout(fn, 0));
  }

  function Query(p, order) {
    return {
      orderBy(field, dir) { return Query(p, { field, dir: dir || "asc" }); },
      where() { return this; },
      limit() { return this; },
      onSnapshot(cb, err) {
        const fire = () => {
          let docs = [...coll(p).entries()].map(([id, d]) => ({ id, data: () => clone(d) }));
          if (order) {
            const f = order.field, s = order.dir === "desc" ? -1 : 1;
            docs.sort((a, b) => {
              const x = a.data()[f], y = b.data()[f];
              if (x === undefined) return 1; if (y === undefined) return -1;
              return (x > y ? 1 : x < y ? -1 : 0) * s;
            });
          }
          cb({ docs, size: docs.length, metadata: { fromCache: false } });
        };
        if (!listeners.has(p)) listeners.set(p, new Set());
        listeners.get(p).add(fire);
        setTimeout(fire, 30);
        return () => listeners.get(p).delete(fire);
      },
      async get() {
        const docs = [...coll(p).entries()].map(([id, d]) => ({ id, exists: true, data: () => clone(d) }));
        return { docs, size: docs.length };
      },
      async add(data) { const id = rid(); coll(p).set(id, clone(data)); emit(p); return Doc(p + "/" + id); },
      doc(id) { return Doc(p + "/" + id); },
    };
  }

  function Doc(path) {
    const i = path.lastIndexOf("/"), p = path.slice(0, i), id = path.slice(i + 1);
    return {
      id,
      async get() { const d = coll(p).get(id); return { id, exists: !!d, data: () => (d ? clone(d) : undefined) }; },
      async set(data) { coll(p).set(id, clone(data)); emit(p); },
      async update(data) {
        const cur = coll(p).get(id);
        if (!cur) { const e = new Error("not found"); e.code = "not_found"; throw e; }
        coll(p).set(id, Object.assign(cur, clone(data))); emit(p);
      },
      async delete() { coll(p).delete(id); emit(p); },
      collection(sub) { return Query(path + "/" + sub); },
    };
  }

  const db = { collection: (p) => Query(p), doc: (p) => Doc(p) };

  const user = {
    id: async () => uid,
    can: async () => true,
    isOwner: () => true,
    canEdit: () => true,
    me: async () => ({ id: uid, name: "Teste" }),
    profiles: async (ids) => Object.fromEntries(ids.map((x) => [x, { name: "Teste" }])),
  };

  const assets = {
    async upload(blob) {
      const id = rid().padEnd(32, "0").slice(0, 32);
      window.__blobs[id] = URL.createObjectURL(blob);
      return { id, url: window.__blobs[id], sizeBytes: blob.size, contentType: blob.type };
    },
    async list() { return { assets: [], usage: {} }; },
    async delete(id) { delete window.__blobs[id]; },
  };

  window.__mockDb = { store, db };
  window.claude = {
    use: async (name) => (name === "db" ? db : name === "user" ? user : name === "assets" ? assets : null),
  };
})();
