"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Login gagal.");
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err.message || "Tidak dapat login.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label htmlFor="admin-password">Password administrator</label>
      <input id="admin-password" type="password" autoComplete="current-password" value={password}
        onChange={(event) => setPassword(event.target.value)} required minLength={12} />
      {error && <div className="alert error">{error}</div>}
      <button className="button primary full" disabled={busy}>{busy ? "Memeriksa…" : "Masuk ke panel"}</button>
    </form>
  );
}
