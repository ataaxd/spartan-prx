import LoginForm from "./LoginForm";

export const metadata = { title: "Login Admin · PR.SOCIAL WebKey" };

export default function LoginPage() {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark">WK</div>
        <p className="eyebrow">PR.SOCIAL · WEBKEY</p>
        <h1>Admin Login</h1>
        <p className="muted">Masuk untuk mengelola lisensi dan perangkat pengguna.</p>
        <LoginForm />
        <p className="tiny muted center">Akses hanya untuk administrator.</p>
      </section>
    </main>
  );
}
