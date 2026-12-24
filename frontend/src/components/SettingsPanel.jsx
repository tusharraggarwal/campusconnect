import { useState } from "react";
import { ChevronRight, LogOut, Moon, Settings, Sun, Trash2, UserPen } from "lucide-react";
import { request } from "../api";
import { Avatar, toneOf } from "./StudentCard";

// profile is null until the required setup is finished.
export default function SettingsPanel({ user, profile, token, theme, onTheme, onEdit, onLogout, onDeleted, onError }) {
  const [busy, setBusy] = useState(false);
  const light = theme === "light";

  async function remove() {
    if (!window.confirm("Delete your student profile? This cannot be undone.")) return;
    setBusy(true);
    try {
      await request("/students/me", { method: "DELETE", token });
      onDeleted("Your profile has been deleted.");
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
      {row(light ? Moon : Sun, light ? "Dark mode" : "Light mode", "Change how the app looks", onTheme)}
      {row(LogOut, "Log out", "Sign out on this device", onLogout)}
      {profile && row(Trash2, "Delete profile", "Removes your profile and connections. Your login stays.", remove, "danger")}
    </div>
  </>;
}
