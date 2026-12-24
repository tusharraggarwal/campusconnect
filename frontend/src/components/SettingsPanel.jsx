import { useState } from "react";
import { ChevronRight, LogOut, Moon, Settings, ShieldCheck, Sun, Trash2, UserPen } from "lucide-react";
import { request } from "../api";
import { Avatar, toneOf } from "./StudentCard";

// profile is null until the required setup is finished.
export default function SettingsPanel({ user, profile, token, theme, onTheme, onEdit, onAdmin, onLogout, onDeleted, onError }) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const light = theme === "light";

  async function remove(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await request("/auth/me", { method: "DELETE", token, body: { password } });
      onDeleted("Your account has been deleted.");
    } catch (err) {
      onError(err);
      setBusy(false);
    }
  }

  const row = (Icon, title, detail, onClick, extra = "") =>
    <button type="button" className={`setting ${extra}`} onClick={onClick} disabled={busy}>
      <Icon size={19}/><span><b>{title}</b><small>{detail}</small></span><ChevronRight size={17}/>
    </button>;

  return <>
    <div className="modal-kicker"><Settings size={15}/> SETTINGS</div>
    <div className={`setting-who ${profile ? toneOf(profile) : ""}`}>
      {profile && <Avatar person={profile}/>}
      <span><b>{profile?.name || user?.full_name}</b><small>{user?.email}</small></span>
    </div>
    <div className="settings">
      {profile && row(UserPen, "Edit profile", "Name, course, skills and what you're looking for", onEdit)}
      {onAdmin && row(ShieldCheck, "Admin", "Reports, accounts and usage", onAdmin)}
      {row(light ? Moon : Sun, light ? "Dark mode" : "Light mode", "Change how the app looks", onTheme)}
      {row(LogOut, "Log out", "Sign out on this device", onLogout)}
      {row(Trash2, "Delete account", "Permanently removes your account and all your data", () => setConfirming(!confirming), "danger")}
      {confirming && <form className="profile-form delete-confirm" onSubmit={remove}>
        <p>This cannot be undone. Your profile and connections will be gone.</p>
        <label>Enter your password to confirm<input required autoFocus type="password" autoComplete="current-password" maxLength="128" value={password} onChange={e => setPassword(e.target.value)}/></label>
        <div className="form-nav">
          <button type="button" className="outline-button" onClick={() => { setConfirming(false); setPassword(""); }} disabled={busy}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy}>Delete my account</button>
        </div>
      </form>}
    </div>
  </>;
}
