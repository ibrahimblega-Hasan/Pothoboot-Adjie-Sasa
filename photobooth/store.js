// Penyimpanan: Supabase jika config diisi, selain itu IndexedDB (demo).
(() => {
  const C = window.CONFIG, live = !!(C.supabaseUrl && C.supabaseAnonKey);
  const load = src => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => no(new Error("Gagal memuat, cek koneksi"));
    document.head.append(s);
  });
  let client;
  async function sb() {
    if (!client) {
      await load("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js");
      client = supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
    }
    return client;
  }
  const idb = () => new Promise((ok, no) => {
    const r = indexedDB.open("photobooth", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("e", { keyPath: "id" });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => {
    const db = await idb();
    return new Promise((ok, no) => {
      const t = db.transaction("e", mode), r = fn(t.objectStore("e"));
      t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error);
    });
  };
  const ext = b => b.type.includes("jpeg") ? "jpg" : b.type.includes("mp4") ? "mp4" : "webm";

  window.Store = {
    live, load,
    // entry: {id,type,guest_name,message,visibility}; files: {media, audio}
    async save(entry, files) {
      if (!live) return tx("readwrite", s => s.put({ ...entry, ...files, created_at: new Date().toISOString() }));
      const c = await sb(), row = { ...entry };
      for (const [key, blob] of Object.entries(files)) {
        if (!blob) continue;
        const path = `${entry.id}/${key}.${ext(blob)}`;
        const { error } = await c.storage.from("kenangan").upload(path, blob, { contentType: blob.type.split(";")[0] });
        // "sudah ada" berarti percobaan sebelumnya sempat berhasil
        if (error && !/exists|duplicate/i.test(error.message)) throw error;
        row[key + "_path"] = path;
      }
      const { error } = await c.from("entries").insert(row);
      if (error && error.code !== "23505") throw error;
    },
    // Tanpa all, hanya yang publik. Dengan all (pengantin login), RLS memberi semuanya.
    async list(all) {
      if (!live) {
        const rows = await tx("readonly", s => s.getAll());
        return rows.filter(r => all || r.visibility === "public")
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map(r => ({ ...r, mediaUrl: r.media && URL.createObjectURL(r.media), audioUrl: r.audio && URL.createObjectURL(r.audio) }));
      }
      const c = await sb();
      let q = c.from("entries").select("*").order("created_at", { ascending: false }).limit(200);
      if (!all) q = q.eq("visibility", "public");
      const { data, error } = await q;
      if (error) throw error;
      const paths = data.flatMap(r => [r.media_path, r.audio_path]).filter(Boolean);
      const urls = {};
      if (paths.length) {
        const res = await c.storage.from("kenangan").createSignedUrls(paths, 3600);
        if (res.error) throw res.error;
        res.data.forEach(d => urls[d.path] = d.signedUrl);
      }
      return data.map(r => ({ ...r, mediaUrl: urls[r.media_path], audioUrl: urls[r.audio_path] }));
    },
    async login(email, password) {
      const { error } = await (await sb()).auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async loggedIn() { return live ? !!(await (await sb()).auth.getSession()).data.session : true; },
    async logout() { if (live) await (await sb()).auth.signOut(); }
  };
})();
