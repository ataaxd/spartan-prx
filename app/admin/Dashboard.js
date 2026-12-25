"use client";

import { useCallback, useEffect, useState } from "react";

function formatDate(value) {
  if (!value) return "Tanpa kedaluwarsa";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default function Dashboard() {
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newKey, setNewKey] = useState("");
  const [busyId, setBusyId] = useState("");
  const [form, setForm] = useState({ label: "", plan: "basic", maxDevices: "1", expiresAt: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/licenses", { cache: "no-store" });
      if (response.status === 401) { window.location.href = "/admin/login"; return; }
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Gagal memuat lisensi.");
      setLicenses(data.licenses || []);
    } catch (err) {
      setError(err.message || "Gagal memuat lisensi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createLicense(event) {
    event.preventDefault();
    setNotice(""); setError(""); setNewKey("");
    try {
      const response = await fetch("/api/admin/licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Gagal membuat key.");
      setNewKey(data.key);
      setNotice("Key berhasil dibuat. Salin sekarang karena nilainya tidak disimpan dalam bentuk asli.");
      setForm({ label: "", plan: "basic", maxDevices: "1", expiresAt: "" });
      await load();
    } catch (err) { setError(err.message || "Gagal membuat key."); }
  }

  async function action(id, actionName) {
    setBusyId(String(id)); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/licenses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: actionName }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Aksi gagal.");
      setNotice(data.message || "Perubahan tersimpan.");
      await load();
    } catch (err) { setError(err.message || "Aksi gagal."); }
    finally { setBusyId(""); }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  async function copyKey() {
    try { await navigator.clipboard.writeText(newKey); setNotice("Key berhasil disalin."); }
    catch { setNotice("Clipboard tidak tersedia. Salin key secara manual."); }
  }

  const activeCount = licenses.filter((item) => item.status === "active" && (!item.expiresAt || new Date(item.expiresAt) > new Date())).length;
  const revokedCount = licenses.filter((item) => item.status === "revoked").length;

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div className="brand-lockup"><div className="brand-mark small">WK</div><div><b>PR.SOCIAL WebKey</b><span>License Control Panel</span></div></div>
        <button className="button ghost" onClick={logout}>Keluar</button>
      </header>

      <section className="page-heading">
        <div><p className="eyebrow">ADMINISTRATOR</p><h1>Pengelolaan lisensi</h1><p className="muted">Buat key, atur masa aktif, dan kelola perangkat yang terhubung.</p></div>
        <button className="button secondary" onClick={load} disabled={loading}>↻ Perbarui</button>
      </section>

      <section className="stats-grid">
        <div className="stat-card"><span>Total key</span><strong>{licenses.length}</strong></div>
        <div className="stat-card"><span>Key aktif</span><strong>{activeCount}</strong></div>
        <div className="stat-card"><span>Key dicabut</span><strong>{revokedCount}</strong></div>
      </section>

      {(error || notice) && <div className={`alert ${error ? "error" : "success"}`}>{error || notice}</div>}
      {newKey && <section className="key-reveal"><div><b>Key baru berhasil dibuat</b><p>Simpan key ini dan kirim kepada pengguna yang berhak. Key lengkap hanya ditampilkan sekali.</p><code>{newKey}</code></div><button className="button primary" onClick={copyKey}>Salin key</button></section>}

      <section className="panel create-panel">
        <div className="section-title"><div><h2>Buat lisensi baru</h2><p className="muted">Tentukan pemilik, paket, batas perangkat, dan masa aktif.</p></div></div>
        <form className="create-grid" onSubmit={createLicense}>
          <div className="field"><label htmlFor="label">Nama pengguna / catatan</label><input id="label" maxLength={80} placeholder="Contoh: Pelanggan A" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required /></div>
          <div className="field"><label htmlFor="plan">Paket</label><select id="plan" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}><option value="basic">Basic</option><option value="plus">Plus</option><option value="pro">Pro</option></select></div>
          <div className="field"><label htmlFor="devices">Batas perangkat</label><input id="devices" type="number" min="1" max="50" value={form.maxDevices} onChange={(e) => setForm({ ...form, maxDevices: e.target.value })} required /></div>
          <div className="field"><label htmlFor="expiry">Kedaluwarsa (opsional)</label><input id="expiry" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
          <div className="form-action"><button className="button primary" type="submit">＋ Buat key lisensi</button></div>
        </form>
      </section>

      <section className="panel">
        <div className="section-title"><div><h2>Daftar lisensi</h2><p className="muted">Key disimpan dalam bentuk hash. Panel hanya menampilkan awalan key.</p></div><span className="pill">{licenses.length} lisensi</span></div>
        {loading ? <p className="muted pad">Memuat data…</p> : licenses.length === 0 ? <p className="empty-state">Belum ada key. Buat lisensi pertama melalui formulir di atas.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Lisensi</th><th>Paket</th><th>Status</th><th>Perangkat</th><th>Kedaluwarsa</th><th>Aksi</th></tr></thead><tbody>
            {licenses.map((item) => {
              const expired = item.expiresAt && new Date(item.expiresAt) <= new Date();
              return <tr key={item.id}>
                <td><b>{item.label || "Tanpa nama"}</b><small>{item.keyPrefix}…</small></td>
                <td><span className="pill">{item.plan.toUpperCase()}</span></td>
                <td><span className={`status ${item.status === "revoked" ? "revoked" : expired ? "expired" : "active"}`}>{item.status === "revoked" ? "Dicabut" : expired ? "Kedaluwarsa" : "Aktif"}</span></td>
                <td>{item.deviceCount} / {item.maxDevices}</td>
                <td>{formatDate(item.expiresAt)}</td>
                <td><div className="actions">
                  {item.status === "revoked" ? <button className="button mini" disabled={busyId === String(item.id)} onClick={() => action(item.id, "activate")}>Aktifkan</button> : <button className="button mini danger" disabled={busyId === String(item.id)} onClick={() => action(item.id, "revoke")}>Cabut</button>}
                  <button className="button mini ghost" disabled={busyId === String(item.id) || item.deviceCount === 0} onClick={() => action(item.id, "reset_devices")}>Reset perangkat</button>
                </div></td>
              </tr>;
            })}
          </tbody></table></div>
        )}
      </section>
      <footer className="footer-note">PR.SOCIAL WebKey · Simpan password admin dan kredensial database secara privat.</footer>
    </main>
  );
}
