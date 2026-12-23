import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Check, Compass, LogOut, Plus, Search, Sparkles, UserPen, Users, X } from "lucide-react";
import { request } from "./api";
import { demoFallback } from "./demoData";
import StudentCard, { Avatar } from "./components/StudentCard";
import SkillNetwork from "./components/SkillNetwork";
import ProfileView from "./components/ProfileView";
import AuthModal from "./components/AuthModal";
import ProfileForm from "./components/ProfileForm";
import ChatPanel from "./components/ChatPanel";

const TOKEN_KEY = "campusconnect_token";
// status: loading | ready | signed-out | offline
const NO_DATA = { status: "loading", students: [], profile: null, recommendations: [], teammates: [] };

async function fetchCampus(token) {
  const students = await request("/students", { token });
  let profile = null, recommendations = [], teammates = [];
  if (token) {
    try {
      profile = await request("/students/me", { token });
    } catch (err) {
      if (err.status !== 404) throw err;
    }
  }
  if (profile) {
    [recommendations, teammates] = await Promise.all([
      request(`/recommendations/${profile.id}`, { token }),
      request(`/teammates/${profile.id}`, { token }),
    ]);
  }
  return { status: "ready", students, profile, recommendations, teammates };
}

function App() {
  const [data,setData] = useState(NO_DATA);
  const [version,setVersion] = useState(0);
  const [active,setActive] = useState("Discover");
  const [search,setSearch] = useState("");
  const [skill,setSkill] = useState("");
  const [modal,setModal] = useState(null);
  const [chatOpen,setChatOpen] = useState(false);
  const [notice,setNotice] = useState("");
  const [authToken,setAuthToken] = useState(()=>localStorage.getItem(TOKEN_KEY) || "");
  const [currentUser,setCurrentUser] = useState(null);

  useEffect(()=>{
    if (!notice) return;
    const timer = setTimeout(()=>setNotice(""), 5000);
    return ()=>clearTimeout(timer);
  },[notice]);
  useEffect(()=>{
    const onKey = e => { if (e.key === "Escape") { setModal(null); setChatOpen(false); } };
    window.addEventListener("keydown", onKey);
    return ()=>window.removeEventListener("keydown", onKey);
  },[]);

  const clearSession = useCallback(()=>{
    localStorage.removeItem(TOKEN_KEY); setAuthToken(""); setCurrentUser(null); setData(NO_DATA); setSkill("");
  },[]);
  const expireSession = useCallback(()=>{ clearSession(); setNotice("Your session expired. Please log in again."); },[clearSession]);

  // Loads the user and campus data, retrying while a sleeping backend wakes up.
  useEffect(()=>{
    let cancelled = false, timer;
    async function load(attempt) {
      try {
        const user = authToken ? await request("/auth/me",{token:authToken}) : null;
        const campus = await fetchCampus(authToken);
        if (cancelled) return;
        setCurrentUser(user); setData(campus);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) {
          if (authToken) expireSession();
          else setData({...NO_DATA, status:"signed-out"});
          return;
        }
        setData({...NO_DATA, status:"offline"});
        if (attempt < 6) timer = setTimeout(()=>load(attempt+1), 10000);
      }
    }
    load(0);
    return ()=>{ cancelled = true; clearTimeout(timer); };
  },[authToken,version,expireSession]);

  const { status, profile, recommendations, teammates } = data;
  const isDemo = status === "offline" || status === "signed-out";
  const community = isDemo ? demoFallback : data.students;

  // The most common skills become one-tap filters.
  const popularSkills = useMemo(()=>{
    const counts = new Map();
    community.forEach(p=>(p.skills||[]).forEach(s=>counts.set(s,(counts.get(s)||0)+1)));
    return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,7).map(([name])=>name);
  },[community]);

  const filtered = useMemo(()=>{
    const q=search.toLowerCase().trim();
    return community.filter(p=>(!skill || (p.skills||[]).includes(skill)) &&
      (!q || [p.name,p.course,p.bio,...(p.skills||[]),...(p.interests||[])].join(" ").toLowerCase().includes(q)));
  },[community,search,skill]);

  const mySkills = useMemo(()=>new Set((profile?.skills||[]).map(s=>s.toLowerCase())),[profile]);
  function connect(person) { setModal(person); }
  function openProfile() {
    if (!authToken) { setModal("auth"); setNotice("Please log in before creating your student profile."); return; }
    if (status !== "ready") { setNotice("Still connecting to the server. Please try again in a moment."); return; }
    setModal("profile");
  }
  function logout() { clearSession(); setModal(null); setNotice("You have been logged out."); }
  function signedIn({access_token,user}) {
    localStorage.setItem(TOKEN_KEY,access_token);
    setData(NO_DATA); setAuthToken(access_token); setCurrentUser(user);
    setModal(null); setNotice("Welcome to CampusConnect, "+user.full_name+"!");
  }
  function profileChanged(message) { setModal(null); setNotice(message); setVersion(v=>v+1); }
  function profileFailed(err) {
    if (err.status === 401) { expireSession(); setModal("auth"); }
    else setNotice(err.message);
  }

  const asCards = matches => matches.map(x=>({...x.student,matchScore:x.score,matchReason:x.reason}));
  const displayList = active==="For you" ? asCards(recommendations) : active==="Find teammates" ? asCards(teammates) : filtered;
  const banner = status === "offline" ? "You're viewing demo profiles. The server is unreachable or still waking up."
    : status === "signed-out" ? "You're viewing demo profiles. Log in with your IILM email to see students on campus." : "";
  const emptyText = status === "loading" ? "Loading profiles... the server can take a minute to wake up."
    : active === "Discover" ? "No matches yet. Try another search or add a profile."
    : !profile ? "Log in and create your profile to get personal matches."
    : "No matches yet. Check back as more students join.";
  const pageCopy = {
    "Discover": { title: "Explore students", detail: "A growing community of people, skills and ideas." },
    "For you": { title: "Recommended for you", detail: "People whose interests and direction overlap with yours." },
    "Find teammates": { title: "Potential teammates", detail: "People who could bring a missing skill to your project." }
  }[active];

  const tabs = [["Discover",Compass],["For you",Sparkles],["Find teammates",Users]];
  function showTab(label) {
    setActive(label);
    const section = document.getElementById("people");
    if (section && section.getBoundingClientRect().top < 0) section.scrollIntoView();
  }
  function explore() { document.getElementById("people")?.scrollIntoView({behavior:"smooth"}); }
  const tabButtons = tabs.map(([label,Icon])=><button key={label} className={active===label?"selected":""} aria-current={active===label?"page":undefined} onClick={()=>showTab(label)}><Icon size={18}/><span>{label}</span></button>);

  return <div className="app-shell">
    <div className="backdrop-glow" aria-hidden="true"><i/><i/><div className="floor"/></div>

    <header className="topbar">
      <a className="brand" href="#" aria-label="campusconnect home"><span className="brand-mark"><Users size={18}/></span><span className="brand-name">campus<em>connect</em></span></a>
      <nav className="nav-pills" aria-label="Sections">{tabButtons}</nav>
      <div className="top-actions">
        {currentUser
          ? <><button className="ghost-button" onClick={openProfile}><UserPen size={17}/><span>{profile ? "Edit profile" : "Create profile"}</span></button>
              <span className="user-chip" title={currentUser.full_name}>{currentUser.full_name[0].toUpperCase()}</span>
              <button className="icon-button" aria-label="Log out" title="Log out" onClick={logout}><LogOut size={18}/></button></>
          : <button className="primary-button compact" onClick={()=>setModal("auth")}>Log in</button>}
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="pill"><Sparkles size={14}/> {currentUser ? `Welcome back, ${currentUser.full_name.split(" ")[0]}` : "Built for IILM students"}</span>
          <h1>Find the people<br/><span>you'll build with.</span></h1>
          <p>Discover teammates and collaborators through shared interests and complementary skills.</p>
          <div className="hero-actions">
            <button className="primary-button" onClick={explore}><Compass size={18}/> Explore students</button>
            <button className="outline-button" onClick={openProfile}><Plus size={17}/> {profile ? "Edit your profile" : "Build your profile"}</button>
          </div>
          <dl className="hero-stats">
            <div><dt>Profiles</dt><dd>{community.length}</dd></div>
            <div><dt>Your matches</dt><dd>{recommendations.length}</dd></div>
            <div><dt>Team options</dt><dd>{teammates.length}</dd></div>
          </dl>
        </div>
        <figure className="hero-visual">
          {community.length > 0
            ? <SkillNetwork students={community} onSelect={connect}/>
            : <div className="network network-empty"><Sparkles size={30}/><span>{status === "loading" ? "Waking up the server..." : "Profiles will appear here"}</span></div>}
          <figcaption>Lines connect shared skills. Drag to rotate, tap a face to meet them.</figcaption>
        </figure>
      </section>

      <section className="people" id="people">
        <div className="section-head">
          <div><h2>{pageCopy.title}</h2><p>{pageCopy.detail}</p></div>
          <span className="result-count">{displayList.length} {displayList.length === 1 ? "result" : "results"}</span>
        </div>
        {active === "Discover" && <div className="filters">
          <label className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search people, skills, interests..." aria-label="Search students"/></label>
          <div className="chips" aria-label="Filter by skill">
            {popularSkills.map(name=><button key={name} className={skill===name?"selected":""} aria-pressed={skill===name} onClick={()=>setSkill(skill===name?"":name)}>{name}</button>)}
          </div>
        </div>}
        {banner && <div className="demo-notice">{banner}</div>}
        <div className="student-grid" key={active}>
          {displayList.map((person,index)=><StudentCard key={person.id} index={index} person={person} score={person.matchScore} reason={person.matchReason} mode={active} mySkills={mySkills} onConnect={connect}/>)}
          {!displayList.length && <div className="empty-state"><Users size={28}/><p>{emptyText}</p></div>}
        </div>
      </section>

      <footer><span>campusconnect · Made for curious minds and big ideas.</span><span>© 2026 CampusConnect AI</span></footer>
    </main>

    <nav className="tab-bar" aria-label="Sections">{tabButtons}</nav>
    {!chatOpen && <button className="ai-fab" onClick={()=>setChatOpen(true)}><Bot size={22}/><span>Ask Campus AI</span></button>}

    {notice && <div className="toast" role="status"><Check size={16}/>{notice}<button aria-label="Dismiss" onClick={()=>setNotice("")}><X size={14}/></button></div>}

    {modal && <div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
      <button className="modal-close" aria-label="Close" onClick={()=>setModal(null)}><X size={19}/></button>
      {modal==="auth" ? <AuthModal onSignedIn={signedIn} onNotice={setNotice}/>
        : modal==="profile" ? <ProfileForm profile={profile} token={authToken} onDone={profileChanged} onError={profileFailed}/>
        : <ProfileView person={modal} onConnect={()=>{setModal(null);setNotice("Connection requests are coming in the next version.")}}/>}
    </div></div>}

    <ChatPanel key={authToken} open={chatOpen} onClose={()=>setChatOpen(false)} token={authToken} onAuthError={expireSession}/>
  </div>;
}

export default App;
