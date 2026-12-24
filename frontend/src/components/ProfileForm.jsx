import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { request } from "../api";
import ChipPicker, { addItems } from "./ChipPicker";

const STEPS = ["About you", "Skills", "Goals"];
const SUGGESTIONS = {
  skills: ["Python", "JavaScript", "React", "Java", "C++", "UI/UX", "Figma", "Machine Learning", "SQL", "Video editing", "Writing", "Marketing"],
  interests: ["Hackathons", "AI", "Startups", "Design", "Open Source", "Research", "Photography", "Music", "Sports", "Gaming"],
  goals: ["Join a hackathon", "Build a project", "Get an internship", "Learn a new skill", "Start a company", "Publish research"],
};
const LOOKING_FOR = ["A teammate", "A study group", "A mentor", "Project ideas"];
const LISTS = Object.keys(SUGGESTIONS);
const EMPTY = { name: "", course: "", year: "1st Year", bio: "", skills: [], interests: [], goals: [], looking_for: "" };

const toForm = profile => profile
  ? Object.fromEntries(Object.entries(EMPTY).map(([key, fallback]) => [key, profile[key] || fallback]))
  : EMPTY;

export default function ProfileForm({ profile, token, onDone, onError }) {
  const [form, setForm] = useState(() => toForm(profile));
  const [drafts, setDrafts] = useState({ skills: "", interests: "", goals: "" });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const formElement = useRef(null);
  const field = name => ({ value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) });
  const picker = (name, legend, placeholder) => <ChipPicker legend={legend} placeholder={placeholder} suggestions={SUGGESTIONS[name]}
    value={form[name]} draft={drafts[name]}
    onChange={value => setForm(current => ({ ...current, [name]: value }))}
    onDraft={text => setDrafts(current => ({ ...current, [name]: text }))}/>;

  async function run(action, message) {
    setBusy(true);
    try {
      await action();
      // Stay busy after success, so the form cannot be sent twice.
      onDone(message);
    } catch (err) {
      setBusy(false);
      onError(err);
    }
  }

  const next = () => { if (formElement.current.reportValidity()) setStep(step + 1); };

  function submit(e) {
    e.preventDefault();
    if (!profile && step < STEPS.length - 1) return next();
    const body = { ...form };
    // Keep anything typed but not yet added.
    for (const key of LISTS) body[key] = addItems(form[key], drafts[key]);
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

  const last = step === STEPS.length - 1;
  return <>
    <div className="modal-kicker"><Sparkles size={15}/> STEP {step + 1} OF {STEPS.length}</div>
    <h2>{profile ? "Edit your profile" : ["Say hello", "What are you into?", "What's next for you?"][step]}</h2>
    <p className="muted">{["The basics classmates will see first.", "Tap what fits, or add your own.", "Help the right people find you."][step]}</p>
    <ol className="steps">{STEPS.map((label, i) => <li key={label} className={i <= step ? "done" : ""} aria-current={i === step ? "step" : undefined}>{label}</li>)}</ol>
    <form className="profile-form" ref={formElement} onSubmit={submit}>
      {step === 0 && <>
        <label>Full name<input required minLength="2" maxLength="100" {...field("name")} placeholder="e.g. Tushar Aggarwal"/></label>
        <div className="form-two">
          <label>Course<input maxLength="120" {...field("course")} placeholder="B.Tech CSE"/></label>
          <label>Year<select {...field("year")}><option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option></select></label>
        </div>
        <label>About you<textarea maxLength="1000" {...field("bio")} placeholder="What are you curious about?"/></label>
      </>}
      {step === 1 && <>
        {picker("skills", "Your skills", "Another skill")}
        {picker("interests", "Your interests", "Another interest")}
      </>}
      {step === 2 && <>
        {picker("goals", "Your goals", "Another goal")}
        <fieldset className="picker">
          <legend>Looking for</legend>
          <div className="picker-options">{LOOKING_FOR.map(option => <button type="button" key={option} className={form.looking_for === option ? "selected" : ""} aria-pressed={form.looking_for === option} onClick={() => setForm({ ...form, looking_for: form.looking_for === option ? "" : option })}>{option}</button>)}</div>
          <label>In your own words<input maxLength="200" {...field("looking_for")} placeholder="A designer for a hackathon..."/></label>
        </fieldset>
      </>}
      <div className="form-nav">
        {step > 0 && <button key="back" type="button" className="outline-button" onClick={() => setStep(step - 1)}><ArrowLeft size={16}/> Back</button>}
        {!last && profile && <button key="next" type="button" className="outline-button" onClick={next}>Next <ArrowRight size={16}/></button>}
        <button key="submit" className="primary-button" type="submit" disabled={busy}>{profile ? "Save changes" : last ? "Create my profile" : "Continue"}</button>
      </div>
      {profile && <button className="danger-link" type="button" onClick={remove} disabled={busy}>Delete my profile</button>}
    </form>
  </>;
}
