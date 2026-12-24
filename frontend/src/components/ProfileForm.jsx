import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { request } from "../api";
import ChipPicker, { addItems } from "./ChipPicker";
import { missingField } from "../profileRules";
import SpaceAvatar, { SPACE_AVATARS } from "./SpaceAvatar";

const STEPS = ["About you", "Skills", "Goals"];
const SUGGESTIONS = {
  skills: ["Python", "JavaScript", "React", "Java", "C++", "UI/UX", "Figma", "Machine Learning", "SQL", "Video editing", "Writing", "Marketing"],
  interests: ["Hackathons", "AI", "Startups", "Design", "Open Source", "Research", "Photography", "Music", "Sports", "Gaming"],
  goals: ["Join a hackathon", "Build a project", "Get an internship", "Learn a new skill", "Start a company", "Publish research"],
};
const LOOKING_FOR = ["A teammate", "A study group", "A mentor", "Project ideas"];
const LISTS = Object.keys(SUGGESTIONS);
const EMPTY = { name: "", course: "", year: "", bio: "", skills: [], interests: [], goals: [], looking_for: "", avatar: "" };

const toForm = profile => profile
  ? Object.fromEntries(Object.entries(EMPTY).map(([key, fallback]) => [key, profile[key] || fallback]))
  : EMPTY;

// setup: the required walk-through after login, whether or not a profile exists yet.
export default function ProfileForm({ profile, setup = false, token, onDone, onError }) {
  const [form, setForm] = useState(() => toForm(profile));
  const [drafts, setDrafts] = useState({ skills: "", interests: "", goals: "" });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const editing = Boolean(profile) && !setup;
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

  // Typed but not yet added entries count too.
  const withDrafts = () => ({ ...form, ...Object.fromEntries(LISTS.map(key => [key, addItems(form[key], drafts[key])])) });
  const move = to => { setProblem(""); setStep(to); };

  function next() {
    if (!formElement.current.reportValidity()) return;
    const missing = missingField(withDrafts());
    if (missing && missing.step <= step) return setProblem(missing.message);
    move(step + 1);
  }

  function submit(e) {
    e.preventDefault();
    if (!editing && step < STEPS.length - 1) return next();
    const body = withDrafts();
    const missing = missingField(body);
    if (missing) { setStep(missing.step); return setProblem(missing.message); }
    setProblem("");
    run(
      () => request(profile ? "/students/me" : "/students", { method: profile ? "PUT" : "POST", token, body }),
      profile ? "Your profile has been updated." : "Your profile has been created!",
    );
  }

  const last = step === STEPS.length - 1;
  return <>
    <div className="modal-kicker"><Sparkles size={15}/> STEP {step + 1} OF {STEPS.length}</div>
    <h2>{editing ? "Edit your profile" : ["Say hello", "What are you into?", "What's next for you?"][step]}</h2>
    <p className="muted">{["The basics classmates will see first.", "Tap what fits, or add your own.", "Help the right people find you."][step]}</p>
    <ol className="steps">{STEPS.map((label, i) => <li key={label} className={i <= step ? "done" : ""} aria-current={i === step ? "step" : undefined}>{label}</li>)}</ol>
    <form className="profile-form" ref={formElement} onSubmit={submit}>
      {step === 0 && <>
        <label>Full name<input required minLength="2" maxLength="100" {...field("name")} placeholder="e.g. Tushar Aggarwal"/></label>
        <div className="form-two">
          <label>Course<input required minLength="2" maxLength="120" {...field("course")} placeholder="B.Tech CSE"/></label>
          <label>Year<select required {...field("year")}><option value="" disabled>Choose your year</option><option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option></select></label>
        </div>
        <fieldset className="picker">
          <legend>Your space avatar (optional)</legend>
          <div className="avatar-options">
            <button type="button" title="Initials" aria-pressed={!form.avatar} className={form.avatar ? "" : "selected"} onClick={() => setForm({ ...form, avatar: "" })}><span>AB</span></button>
            {Object.entries(SPACE_AVATARS).map(([id, art]) => {
              const value = `space:${id}`, chosen = form.avatar === value;
              return <button type="button" key={id} title={art[0]} aria-pressed={chosen} className={chosen ? "selected" : ""} onClick={() => setForm({ ...form, avatar: value })}><SpaceAvatar art={art} className="avatar"/></button>;
            })}
          </div>
        </fieldset>
        <label>About you (optional)<textarea maxLength="1000" {...field("bio")} placeholder="What are you curious about?"/></label>
      </>}
      {step === 1 && <>
        {picker("skills", "Your skills (at least 2)", "Another skill")}
        {picker("interests", "Your interests (at least 2)", "Another interest")}
      </>}
      {step === 2 && <>
        {picker("goals", "Your goals (optional)", "Another goal")}
        <fieldset className="picker">
          <legend>Looking for (required)</legend>
          <div className="picker-options">{LOOKING_FOR.map(option => <button type="button" key={option} className={form.looking_for === option ? "selected" : ""} aria-pressed={form.looking_for === option} onClick={() => setForm({ ...form, looking_for: form.looking_for === option ? "" : option })}>{option}</button>)}</div>
          <label>In your own words<input maxLength="200" {...field("looking_for")} placeholder="A designer for a hackathon..."/></label>
        </fieldset>
      </>}
      {problem && <p className="form-problem" role="alert">{problem}</p>}
      <div className="form-nav">
        {step > 0 && <button key="back" type="button" className="outline-button" onClick={() => move(step - 1)}><ArrowLeft size={16}/> Back</button>}
        {!last && editing && <button key="next" type="button" className="outline-button" onClick={next}>Next <ArrowRight size={16}/></button>}
        <button key="submit" className="primary-button" type="submit" disabled={busy}>{editing ? "Save changes" : !last ? "Continue" : profile ? "Save my profile" : "Create my profile"}</button>
      </div>
    </form>
  </>;
}
