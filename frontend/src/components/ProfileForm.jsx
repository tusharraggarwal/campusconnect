import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { request } from "../api";

const LISTS = ["skills", "interests", "goals"];
const EMPTY = { name: "", course: "", year: "1st Year", bio: "", skills: "", interests: "", goals: "", looking_for: "" };

function toForm(profile) {
  if (!profile) return EMPTY;
  return Object.fromEntries(Object.keys(EMPTY).map(key =>
    [key, LISTS.includes(key) ? (profile[key] || []).join(", ") : profile[key] || ""]));
}

export default function ProfileForm({ profile, token, onDone, onError }) {
  const [form, setForm] = useState(() => toForm(profile));
  const [busy, setBusy] = useState(false);
  const field = name => ({ value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) });

  async function run(action, message) {
    setBusy(true);
    try {
      await action();
      onDone(message);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  function save(e) {
    e.preventDefault();
    const body = { ...form };
    for (const key of LISTS) body[key] = form[key].split(",").map(x => x.trim()).filter(Boolean);
    run(
      () => request(profile ? "/students/me" : "/students", { method: profile ? "PUT" : "POST", token, body }),
      profile ? "Your profile has been updated." : "Your profile has been created!",
    );
  }

  function remove() {
    if (window.confirm("Delete your student profile? This cannot be undone.")) {
      run(() => request("/students/me", { method: "DELETE", token }), "Your profile has been deleted.");
    }
  }

  return <>
    <div className="modal-kicker"><Sparkles size={15}/> JOIN THE COMMUNITY</div>
    <h2>{profile ? "Edit your student profile" : "Create your student profile"}</h2>
    <p className="muted">Help others discover what you bring to the table.</p>
    <form className="profile-form" onSubmit={save}>
      <label>Full name<input required minLength="2" maxLength="100" {...field("name")} placeholder="e.g. Tushar Aggarwal"/></label>
      <div className="form-two">
        <label>Course<input maxLength="120" {...field("course")} placeholder="B.Tech CSE"/></label>
        <label>Year<select {...field("year")}><option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option></select></label>
      </div>
      <label>About you<textarea maxLength="1000" {...field("bio")} placeholder="What are you curious about?"/></label>
      <label>Skills <small>comma separated</small><input {...field("skills")} placeholder="Python, React, UI/UX"/></label>
      <label>Interests <small>comma separated</small><input {...field("interests")} placeholder="AI, badminton, startups"/></label>
      <label>Goals <small>comma separated</small><input {...field("goals")} placeholder="Build a product, learn ML"/></label>
      <label>Looking for<input maxLength="200" {...field("looking_for")} placeholder="A teammate, study group..."/></label>
      <button className="primary-button full-width" type="submit" disabled={busy}>{profile ? "Save changes" : "Create my profile"} <ArrowRight size={16}/></button>
      {profile && <button className="outline-button full-width" type="button" onClick={remove} disabled={busy}>Delete my profile</button>}
    </form>
  </>;
}
