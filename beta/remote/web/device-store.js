/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/**
 * What a phone that is a device keeps, and where (docs/CLOUD.md §10.4): IndexedDB, database
 * `dap-share-device`, for the records (the CryptoKeys `wrap` and `keep`, the box key, the vault
 * keys, the card, the marks and lists sealed with `keep`, the queue, the notes), and the browser's
 * private files (OPFS, `navigator.storage.getDirectory()`) for bytes (`sealing/`, `held/`). This is
 * the storage device-core.js is given in the page; Node gives it one in memory (test/device-store.js).
 *
 *   const storage = openDeviceStore();
 *   await storage.put("card", { card, serial });  await storage.get("card");  await storage.delete("card");
 *   const f = storage.file("sealing/0123456789abcdef.part");
 *   await f.write(bytes); await f.append(bytes); await f.size(); await f.read(at, n); await f.remove();
 *   await storage.list("sealing/");            // the names of the files under a prefix
 *   await storage.wipe(["wrap", "keep", "box", "install"]);   // everything else gone (Forget the computer)
 *
 * Nothing is kept here that a key is in, in clear: device-core.js wraps every key it keeps with
 * `wrap` (AES-KW) or seals it with `keep` (AES-GCM) before it gives it to `put`, and a file key is
 * kept wrapped. A record is written when the browser says the transaction is `complete`.
 *
 * Bytes go to OPFS where the browser can write a file there from the page
 * (`FileSystemFileHandle.createWritable`); a browser without that (an older WebKit, where OPFS is
 * written only from a worker) keeps them in IndexedDB instead, a piece per append, in the store
 * `bytes`. Which of the two holds them is chosen at the first start and kept (`bytes_in`), so that
 * a browser that learns OPFS later still finds what it put away before.
 *
 * Chromium writes a writable stream to a copy and puts it in place at `close()`: a file appended
 * to piece by piece keeps one stream open until anything else is done with any file (a size, a
 * read, a write, a removal, a list), which puts it in place first. So a sealing's `.part` is whole
 * on disk before its `.json` says that it is sealed.
 *
 * No optional chaining, no ??: this module also loads on an older WebKit.
 */

export const DEVICE_DB = "beta-dap-share-device";
const RECORDS = "kept";
const BYTES = "bytes";

const isName = (name) => typeof name === "string" && /^[a-z]+\/[A-Za-z0-9._-]+$/.test(name);
const asBytes = (v) => (v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : null);

/**
 * The device's storage. `indexedDB` and `storage` (navigator.storage) are the browser's unless
 * given; `bytesIn` ("opfs" or "idb") chooses for a test where bytes go the first time.
 */
export function openDeviceStore({ indexedDB: idb = typeof indexedDB !== "undefined" ? indexedDB : null, storage: st = typeof navigator !== "undefined" ? navigator.storage : null, name = DEVICE_DB, bytesIn = null } = {}) {
  if (!idb) throw new Error("no IndexedDB");
  let db = null;
  function open() {
    if (!db) {
      db = new Promise((resolve, reject) => {
        let r;
        try {
          r = idb.open(name, 1);
        } catch (e) {
          return reject(e);
        }
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains(RECORDS)) d.createObjectStore(RECORDS);
          if (!d.objectStoreNames.contains(BYTES)) d.createObjectStore(BYTES);
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error || new Error("IndexedDB"));
        r.onblocked = () => reject(new Error("IndexedDB is blocked"));
      });
      db.catch(() => {
        db = null; // asked again the next time
      });
    }
    return db;
  }
  /** One transaction; resolves with what `fn` gave once the browser says it is `complete` (written, not only asked for). */
  function tx(store, mode, fn) {
    return open().then(
      (d) =>
        new Promise((resolve, reject) => {
          const t = d.transaction(store, mode);
          const out = fn(t.objectStore(store));
          t.oncomplete = () => resolve(out && typeof out === "object" && "result" in out ? out.result : out);
          t.onerror = t.onabort = () => reject(t.error || new Error("IndexedDB"));
        })
    );
  }
  const getRecord = (key) => tx(RECORDS, "readonly", (s) => s.get(key));
  const putRecord = (key, value) => tx(RECORDS, "readwrite", (s) => s.put(value, key)).then(() => undefined);
  const deleteRecord = (key) => tx(RECORDS, "readwrite", (s) => s.delete(key)).then(() => undefined);
  const recordKeys = () => tx(RECORDS, "readonly", (s) => s.getAllKeys());

  /* ---- where bytes go ---- */
  let where = null; // a promise of "opfs" or "idb"
  let root = null; // the OPFS directory
  function backend() {
    if (!where) {
      where = (async () => {
        const kept = await getRecord("bytes_in");
        if (kept === "opfs" || kept === "idb") {
          if (kept === "opfs") root = await st.getDirectory().then((r) => r.getDirectoryHandle("beta-dap-share", { create: true }));
          return kept;
        }
        let choice = bytesIn === "idb" ? "idb" : "opfs";
        if (choice === "opfs") {
          try {
            root = st && typeof st.getDirectory === "function" ? await st.getDirectory().then((r) => r.getDirectoryHandle("beta-dap-share", { create: true })) : null;
            if (!root) throw new Error("no OPFS");
            const probe = await root.getFileHandle(".probe", { create: true });
            if (typeof probe.createWritable !== "function") throw new Error("OPFS is not written from a page here");
            const w = await probe.createWritable();
            await w.write(new Uint8Array([1]));
            await w.close();
            await root.removeEntry(".probe");
          } catch (e) {
            root = null;
            choice = "idb";
          }
        }
        await putRecord("bytes_in", choice);
        return choice;
      })().catch((e) => {
        where = null;
        throw e;
      });
    }
    return where;
  }

  /* ---- OPFS ---- */
  const split = (n) => [n.slice(0, n.indexOf("/")), n.slice(n.indexOf("/") + 1)];
  const notFound = (e) => e && (e.name === "NotFoundError" || e.name === "TypeMismatchError");
  async function dirOf(sub, create) {
    try {
      return await root.getDirectoryHandle(sub, { create });
    } catch (e) {
      if (!create && notFound(e)) return null;
      throw e;
    }
  }
  async function handleOf(n, create) {
    const [sub, base] = split(n);
    const d = await dirOf(sub, create);
    if (!d) return null;
    try {
      return await d.getFileHandle(base, { create });
    } catch (e) {
      if (!create && notFound(e)) return null;
      throw e;
    }
  }
  // The one stream that is open: { name, writer, at }. Put in place before anything else is done.
  let open1 = null;
  let chain = Promise.resolve();
  /** Everything with bytes is done one at a time, in the order asked. */
  function serial(fn) {
    const run = chain.then(fn, fn);
    chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }
  async function settle(keepName) {
    if (open1 && open1.name !== keepName) {
      const w = open1.writer;
      open1 = null;
      await w.close();
    }
  }
  const opfs = {
    async size(n) {
      await settle(null);
      const h = await handleOf(n, false);
      return h ? (await h.getFile()).size : 0;
    },
    async read(n, at, len) {
      await settle(null);
      const h = await handleOf(n, false);
      if (!h) return new Uint8Array(0);
      const f = await h.getFile();
      return new Uint8Array(await f.slice(at, at + len).arrayBuffer());
    },
    async append(n, bytes) {
      await settle(n);
      if (!open1) {
        const h = await handleOf(n, true);
        const size = (await h.getFile()).size;
        const writer = await h.createWritable({ keepExistingData: true });
        await writer.seek(size);
        open1 = { name: n, writer };
      }
      await open1.writer.write(bytes);
    },
    async write(n, bytes) {
      await settle(null);
      const h = await handleOf(n, true);
      const w = await h.createWritable({ keepExistingData: false });
      await w.write(bytes);
      await w.close();
    },
    async remove(n) {
      await settle(null);
      const [sub, base] = split(n);
      const d = await dirOf(sub, false);
      if (!d) return;
      try {
        await d.removeEntry(base);
      } catch (e) {
        if (!notFound(e)) throw e;
      }
    },
    async list(prefix) {
      await settle(null);
      const sub = prefix.slice(0, prefix.indexOf("/"));
      const d = await dirOf(sub, false);
      const out = [];
      if (!d) return out;
      for await (const entry of d.values()) if (entry.kind === "file") out.push(sub + "/" + entry.name);
      return out.filter((x) => x.startsWith(prefix)).sort();
    },
  };

  /* ---- IndexedDB, for a browser that cannot write OPFS from a page: a file is its pieces ---- */
  const metaKey = (n) => "m:" + n;
  const pieceKey = (n, i) => "p:" + n + ":" + i;
  const getByte = (key) => tx(BYTES, "readonly", (s) => s.get(key));
  const idbFiles = {
    async meta(n) {
      const m = await getByte(metaKey(n));
      return m && Array.isArray(m.sizes) ? m : { sizes: [] };
    },
    async size(n) {
      return (await this.meta(n)).sizes.reduce((a, b) => a + b, 0);
    },
    async read(n, at, len) {
      const m = await this.meta(n);
      const out = [];
      let o = 0;
      let need = len;
      for (let i = 0; i < m.sizes.length && need > 0; i++) {
        const sz = m.sizes[i];
        if (o + sz > at) {
          const piece = await getByte(pieceKey(n, i));
          const from = Math.max(0, at - o);
          const part = piece.subarray(from, Math.min(sz, from + need));
          out.push(part);
          need -= part.length;
          at += part.length;
        }
        o += sz;
      }
      const all = new Uint8Array(out.reduce((a, b) => a + b.length, 0));
      let p = 0;
      for (const b of out) {
        all.set(b, p);
        p += b.length;
      }
      return all;
    },
    async append(n, bytes) {
      const m = await this.meta(n);
      const i = m.sizes.length;
      const copy = Uint8Array.from(bytes);
      await tx(BYTES, "readwrite", (s) => {
        s.put(copy, pieceKey(n, i));
        s.put({ sizes: m.sizes.concat([copy.length]) }, metaKey(n));
      });
    },
    async write(n, bytes) {
      await this.remove(n);
      await this.append(n, bytes);
    },
    async remove(n) {
      const m = await this.meta(n);
      await tx(BYTES, "readwrite", (s) => {
        for (let i = 0; i < m.sizes.length; i++) s.delete(pieceKey(n, i));
        s.delete(metaKey(n));
      });
    },
    async list(prefix) {
      const keys = await tx(BYTES, "readonly", (s) => s.getAllKeys());
      return keys.filter((k) => typeof k === "string" && k.startsWith("m:" + prefix)).map((k) => k.slice(2)).sort();
    },
  };
  const bytesOf = async () => ((await backend()) === "opfs" ? opfs : idbFiles);
  const viaBytes = (fn) => serial(async () => fn(await bytesOf()));

  return {
    get: (key) => getRecord(key),
    put: (key, value) => putRecord(key, value),
    delete: (key) => deleteRecord(key),
    list: (prefix) => viaBytes((b) => b.list(prefix)),
    file(n) {
      if (!isName(n)) throw new Error("a file is <folder>/<name>");
      return {
        size: () => viaBytes((b) => b.size(n)),
        read: (at, len) => viaBytes((b) => b.read(n, at, len)),
        append: (bytes) => viaBytes((b) => b.append(n, asBytes(bytes))),
        write: (bytes) => viaBytes((b) => b.write(n, asBytes(bytes))),
        remove: () => viaBytes((b) => b.remove(n)),
      };
    },
    /** Where bytes are kept here: "opfs" or "idb". */
    where: () => backend(),
    /** Every open file put in place (before the page is hidden, say). */
    flush: () => serial(() => settle(null)),
    /** Everything kept is gone but the records named in `keep` (the page's own keys, when the computer is forgotten). */
    async wipe(keep = []) {
      for (const k of await recordKeys()) if (keep.indexOf(k) === -1 && k !== "bytes_in") await deleteRecord(k);
      await viaBytes(async (b) => {
        for (const prefix of ["sealing/", "held/", "serving/", "fetching/", "leaving/", "project/"]) for (const n of await b.list(prefix)) await b.remove(n);
      });
    },
  };
}
