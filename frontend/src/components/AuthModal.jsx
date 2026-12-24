import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { request } from "../api";
import PrivacyNotice from "./PrivacyNotice";

export default function AuthModal({ startWith = "login", onSignedIn, onNotice }) {
  const [mode, setMode] = useState(startWith);
  const [step, setStep] = useState("credentials");
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const verifying = step === "verify";
  const forgot = step === "forgot";
  const resetting = step === "reset";
  const field = name => ({ value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (forgot) {
        await sendResetCode();
        setForm({ ...form, password: "" });
        setCode("");
        setStep("reset");
      } else if (resetting) {
        onSignedIn(await request("/auth/reset-password", { method: "POST", body: { email: form.email, code, password: form.password } }));
      } else if (verifying) {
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
      if (step === "credentials" && (err.status === 403 || (mode === "register" && err.status === 429))) setStep("verify");
      onNotice(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendResetCode() {
    const data = await request("/auth/forgot-password", { method: "POST", body: { email: form.email } });
    onNotice(data.message);
  }

  async function resend() {
    try {
      if (resetting) return await sendResetCode();
      const data = await request(`/auth/resend-verification?email=${encodeURIComponent(form.email)}`, { method: "POST" });
      onNotice(data.message);
    } catch (err) {
      onNotice(err.message);
    }
  }

  const title = forgot || resetting ? "Reset your password" : verifying ? "Verify your email" : mode === "register" ? "Create your account" : "Welcome back";
  const hint = forgot ? "Enter your university email and we'll send you a six-digit code."
    : resetting ? "Enter the code from your email and choose a new password."
    : verifying ? "Enter the six-digit code sent to your university email."
    : "Use your @iilm.edu email address to access CampusConnect.";
  const action = forgot ? "Send code" : resetting ? "Set new password" : verifying ? "Verify and continue" : mode === "register" ? "Create account" : "Log in";
  const newPassword = resetting || verifying || mode === "register";
  // Verification sets the name and password, so ask for whichever we lack.
  const askName = step === "credentials" ? mode === "register" : verifying && mode === "login";
  const askPassword = step === "credentials" || resetting || (verifying && mode === "login");

  return <>
    <div className="modal-kicker"><Sparkles size={15}/> IILM STUDENT ACCESS</div>
    <h2>{title}</h2>
    <p className="muted">{hint}</p>
    <form className="profile-form" onSubmit={submit}>
      {askName && <label>Full name<input required minLength="2" maxLength="100" {...field("full_name")} placeholder="Your full name"/></label>}
      <label>University email<input required type="email" {...field("email")} placeholder="you@iilm.edu" disabled={verifying || resetting}/></label>
      {(verifying || resetting) && <label>{resetting ? "Reset code" : "Verification code"}<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code"/></label>}
      {askPassword && <label>{resetting ? "New password" : "Password"}<input key={resetting ? "new" : "current"} required type="password" autoComplete={newPassword ? "new-password" : "current-password"} minLength={newPassword ? 10 : 1} maxLength="128" {...field("password")} placeholder={newPassword ? "At least 10 characters" : "Your password"}/></label>}
      <button className="primary-button full-width" type="submit" disabled={busy}>{busy ? "Please wait..." : action} <ArrowRight size={16}/></button>
    </form>
    {mode === "register" && !forgot && !resetting && <details className="privacy-details"><summary>Privacy: what we store and who sees it</summary><PrivacyNotice/></details>}
    {step === "credentials" && mode === "login" && <p className="auth-switch"><button type="button" onClick={() => setStep("forgot")}>Forgot password?</button></p>}
    {step === "credentials" && <p className="auth-switch">{mode === "register" ? "Already registered?" : "New to CampusConnect?"} <button type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Log in" : "Create an account"}</button></p>}
    {(verifying || resetting) && <p className="auth-switch">Didn't receive a code? <button type="button" onClick={resend}>Resend code</button> · <button type="button" onClick={() => setStep(resetting ? "forgot" : "credentials")}>Go back</button></p>}
    {forgot && <p className="auth-switch"><button type="button" onClick={() => setStep("credentials")}>Back to log in</button></p>}
  </>;
}
