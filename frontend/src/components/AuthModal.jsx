import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { request } from "../api";

export default function AuthModal({ onSignedIn, onNotice }) {
  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("credentials");
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const verifying = step === "verify";
  const field = name => ({ value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (verifying) {
        onSignedIn(await request("/auth/verify", { method: "POST", body: { ...form, code } }));
      } else if (mode === "register") {
        await request("/auth/register", { method: "POST", body: form });
        setStep("verify");
        onNotice("Verification code sent to your IILM email.");
      } else {
        onSignedIn(await request("/auth/login", { method: "POST", body: { email: form.email, password: form.password } }));
      }
    } catch (err) {
      // Unverified account, or a code was sent moments ago: let the user enter it.
      if (!verifying && (err.status === 403 || (mode === "register" && err.status === 429))) setStep("verify");
      onNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    try {
      const data = await request(`/auth/resend-verification?email=${encodeURIComponent(form.email)}`, { method: "POST" });
      onNotice(data.message);
    } catch (err) {
      onNotice(err.message);
    }
  }

  return <>
    <div className="modal-kicker"><Sparkles size={15}/> IILM STUDENT ACCESS</div>
    <h2>{verifying ? "Verify your email" : mode === "register" ? "Create your account" : "Welcome back"}</h2>
    <p className="muted">{verifying ? "Enter the six-digit code sent to your university email." : "Use your @iilm.edu email address to access CampusConnect."}</p>
    <form className="profile-form" onSubmit={submit}>
      {/* Verification sets the name and password, so ask for the name if we lack it. */}
      {(verifying ? mode === "login" : mode === "register") && <label>Full name<input required minLength="2" maxLength="100" {...field("full_name")} placeholder="Your full name"/></label>}
      <label>University email<input required type="email" {...field("email")} placeholder="you@iilm.edu" disabled={verifying}/></label>
      {(!verifying || mode === "login") && <label>Password<input required type="password" minLength={mode === "register" || verifying ? 10 : 1} maxLength="128" {...field("password")} placeholder={mode === "register" ? "At least 10 characters" : "Your password"}/></label>}
      {verifying && <label>Verification code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code"/></label>}
      <button className="primary-button full-width" type="submit" disabled={busy}>{busy ? "Please wait..." : verifying ? "Verify and continue" : mode === "register" ? "Create account" : "Log in"} <ArrowRight size={16}/></button>
    </form>
    {!verifying && <p className="auth-switch">{mode === "register" ? "Already registered?" : "New to CampusConnect?"} <button type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Log in" : "Create an account"}</button></p>}
    {verifying && <p className="auth-switch">Didn't receive a code? <button type="button" onClick={resend}>Resend code</button> · <button type="button" onClick={() => setStep("credentials")}>Go back</button></p>}
  </>;
}
