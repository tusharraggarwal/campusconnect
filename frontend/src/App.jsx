import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, Bell, Bot, Check, ChevronDown, Compass,
  MessageCircle, Plus, Search, Sparkles, Users, X, Zap
} from "lucide-react";
import { request } from "./api";
import { demoFallback } from "./demoData";
import StudentCard, { Avatar } from "./components/StudentCard";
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
    localStorage.removeItem(TOKEN_KEY); setAuthToken(""); setCurrentUser(null); setData(NO_DATA);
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
  const apiOnline = status === "ready" || status === "signed-out";
  const isDemo = status === "offline" || status === "signed-out";
  const community = isDemo ? demoFallback : data.students;

  const filtered = useMemo(()=>{
    const q=search.toLowerCase().trim();
    if(!q) return community;
    return community.filter(p=>[p.name,p.course,p.bio,...(p.skills||[]),...(p.interests||[])].join(" ").toLowerCase().includes(q));
  },[community,search]);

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
    "Discover": { kicker: "CAMPUS NETWORK / DISCOVER", title: <>Discover. <span>Connect.</span> Grow.</>, description: "Meet curious minds, explore new interests and find people to build something meaningful with.", section: "Explore students", detail: "A growing community of people, skills and ideas." },
    "For you": { kicker: "INTELLIGENCE / PERSONALIZED MATCHES", title: <>Your next <span>great connection</span> starts here.</>, description: "AI-assisted suggestions shaped by your skills, interests and goals.", section: "Recommended for you", detail: "A closer look at people whose interests and direction overlap with yours." },
    "Find teammates": { kicker: "COLLABORATION / TEAM BUILDER", title: <>Build better. <span>Together.</span></>, description: "Find collaborators with complementary strengths and shared ambitions.", section: "Potential teammates", detail: "Explore people who could bring a missing skill or fresh perspective to your project." }
  }[active];

  const comingSoon = feature => setNotice(`${feature} are coming in the next version.`);
  const tabs = [["Discover",Compass],["For you",Sparkles],["Find teammates",Users]];

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark"><Users size={20}/></span><span>campus<span className="brand-accent">connect</span><sup>AI</sup></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav>
        {tabs.map(([label,Icon])=><button key={label} className={`nav-link ${active===label?"selected":""}`} onClick={()=>setActive(label)}><Icon size={18}/>{label}{label==="For you"&&<span className="nav-dot"/>}</button>)}
      </nav>
      <div className="workspace-label network-label">CAMPUS INTELLIGENCE</div>
      <div className="sidebar-feature"><div className="feature-icon"><Zap size={15}/></div><div><b>AI match engine</b><span>Finding your next connection</span></div><i/></div>
      <div className="sidebar-bottom">
        <div className="campus-card"><div className="campus-icon"><Bot size={19}/></div><b>Your AI collaboration hub.</b><p>Discover people, combine strengths and turn ideas into projects.</p><span className="campus-card-glow"/></div>
        <div className="mini-profile"><div className="mini-avatar">{currentUser?.full_name?.[0]||"S"}</div><div><b>{currentUser?.full_name||"Student account"}</b><span>{currentUser?"Verified account":"Explore mode"}</span></div><ChevronDown size={15}/></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><span className="brand-mark"><Users size={18}/></span>campusconnect<sup>AI</sup></div>
        <div className="breadcrumb">Community <span>/</span> <b>{active}</b></div>
        <div className="top-actions"><span className={`api-status ${apiOnline?"online":""}`}><i/>{apiOnline?"API connected":"Demo preview"}</span><button className="icon-button notification" aria-label="Notifications" onClick={()=>comingSoon("Notifications")}><Bell size={18}/></button>{currentUser?<button className="outline-button" onClick={logout}>Log out</button>:<button className="outline-button" onClick={()=>setModal("auth")}>Log in</button>}<button className="primary-button compact" onClick={openProfile}><Plus size={16}/> {profile ? "Edit profile" : "Create profile"}</button></div>
      </header>
      <nav className="mobile-tabs" aria-label="Sections">
        {tabs.map(([label,Icon])=><button key={label} className={active===label?"selected":""} aria-current={active===label?"page":undefined} onClick={()=>{setActive(label);window.scrollTo(0,0);}}><Icon size={15}/>{label}</button>)}
      </nav>

      <section className="command-header">
        <div className="command-heading">
          <div className="eyebrow"><span className="live-pulse"/> CAMPUSCONNECT INTELLIGENCE / {active.toUpperCase()}</div>
          <h1>{active === "Discover" ? <>Your campus.<br/><span>Infinite possibilities.</span></> : active === "For you" ? <>Connections that<br/><span>make sense for you.</span></> : <>Find your next<br/><span>project partner.</span></>}</h1>
          <p>{pageCopy.description}</p>
          <div className="command-actions">
            <button className="primary-button" onClick={()=>document.getElementById("people")?.scrollIntoView({behavior:"smooth"})}><Compass size={16}/> Explore network <ArrowRight size={16}/></button>
            <button className="outline-button" onClick={openProfile}><Plus size={15}/> {profile ? "Edit your profile" : "Build your profile"}</button>
          </div>
        </div>
        <div className="intelligence-panel">
          <div className="intelligence-top"><div className="intelligence-icon"><Bot size={19}/></div><div><b>Campus AI engine</b><span><i/> {apiOnline ? "Connected to your campus data" : "Preview mode · sample insights"}</span></div><span className="engine-version">LIVE</span></div>
          <div className="intelligence-orb"><div className="orb-ring orb-ring-a"/><div className="orb-ring orb-ring-b"/><div className="orb-center"><Sparkles size={25}/></div><span className="orb-dot orb-dot-a"/><span className="orb-dot orb-dot-b"/></div>
          <div className="intelligence-caption"><b>{active === "Find teammates" ? "Team compatibility" : active === "For you" ? "Personalized discovery" : "Smarter campus discovery"}</b><span>{active === "Find teammates" ? "Bring different strengths together." : active === "For you" ? "Find people aligned with your interests." : "Turn shared interests into real connections."}</span></div>
        </div>
      </section>

      <section className="overview-metrics">
        <div className="metric-card"><span className="metric-icon purple"><Users size={17}/></span><div><b>{community.length.toString().padStart(2,"0")}</b><span>Campus profiles</span></div><small>COMMUNITY</small></div>
        <div className="metric-card"><span className="metric-icon blue"><Sparkles size={17}/></span><div><b>{recommendations.length.toString().padStart(2,"0")}</b><span>Suggested for you</span></div><small>AI MATCHES</small></div>
        <div className="metric-card"><span className="metric-icon green"><Zap size={17}/></span><div><b>{teammates.length.toString().padStart(2,"0")}</b><span>Team possibilities</span></div><small>COLLABORATE</small></div>
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-main" id="people">
          <div className="dashboard-section-title"><div><div className="eyebrow">{pageCopy.kicker}</div><h2>{pageCopy.section}</h2><p>{pageCopy.detail}</p></div><span className="result-count">{displayList.length} RESULTS</span></div>
          <div className="filter-row"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search people, skills, interests..."/></div><div className="filter-label"><Sparkles size={15}/> {active==="For you"?"ML-powered matches":active==="Find teammates"?"Complementary skills":"Explore students"}</div></div>
          {banner && <div className="demo-notice">{banner}</div>}
          <div className="student-grid">{displayList.map(person=><StudentCard key={person.id} person={person} score={person.matchScore} reason={person.matchReason} mode={active} onConnect={connect} onSave={()=>comingSoon("Saved profiles")}/>)}{!displayList.length&&<div className="empty-state">{emptyText}</div>}</div>
        </div>
        <aside className="dashboard-rail">
          <div className="rail-card focus-card"><div className="rail-card-heading"><span className="rail-icon"><Sparkles size={15}/></span><span>AI INSIGHT</span><span className="rail-live">● ACTIVE</span></div><h3>{active === "Find teammates" ? "Build a balanced team" : active === "For you" ? "Your next connection is closer" : "Your campus is full of potential"}</h3><p>{active === "Find teammates" ? "Look for collaborators whose strengths add something different to your own." : active === "For you" ? "Explore students with overlapping interests, skills and goals." : "Discover people beyond your usual circle and find new opportunities to collaborate."}</p><div className="insight-graphic"><div className="insight-node node-main"><Bot size={17}/></div><span className="insight-line line-one"/><span className="insight-line line-two"/><span className="insight-node node-small one"/><span className="insight-node node-small two"/><span className="insight-node node-small three"/></div><button className="rail-action" onClick={()=>setActive(active === "Discover" ? "For you" : "Find teammates")}>{active === "Discover" ? "See your AI matches" : "Explore team candidates"}<ArrowRight size={14}/></button></div>
          <div className="rail-card quick-card"><div className="rail-card-heading"><span className="rail-icon cyan"><Zap size={15}/></span><span>QUICK ACTIONS</span></div><button onClick={openProfile}><Plus size={15}/> {profile ? "Edit your student profile" : "Complete your student profile"}<ArrowUpRight size={14}/></button><button onClick={()=>setChatOpen(true)}><Bot size={15}/> Ask Campus AI<ArrowUpRight size={14}/></button><button onClick={()=>setActive("Find teammates")}><Users size={15}/> Find project teammates<ArrowUpRight size={14}/></button></div>
          <div className="rail-note"><span className="note-spark">✦</span><div><b>Good things happen together.</b><p>Share what you're learning. Find people who want to build with you.</p></div></div>
        </aside>
      </section>
      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Users size={17}/></span>campus<span className="brand-accent">connect</span><sup>AI</sup></a><span>Made for curious minds and big ideas.</span><span>© 2026 CampusConnect AI</span></footer>
    </main>

    <button className="ai-fab" onClick={()=>setChatOpen(true)}><Bot size={19}/><span>Ask Campus AI</span><span className="fab-spark">✦</span></button>

    {notice && <div className="toast" role="status"><Check size={16}/>{notice}<button aria-label="Dismiss" onClick={()=>setNotice("")}><X size={14}/></button></div>}

    {modal && <div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
      <button className="modal-close" aria-label="Close" onClick={()=>setModal(null)}><X size={19}/></button>
      {modal==="auth" ? <AuthModal onSignedIn={signedIn} onNotice={setNotice}/>
        : modal==="profile" ? <ProfileForm profile={profile} token={authToken} onDone={profileChanged} onError={profileFailed}/>
        : <><div className="profile-modal-head"><Avatar person={modal} size="xl"/><div><h2>{modal.name}</h2><p className="muted">{[modal.course,modal.year].filter(Boolean).join(" · ")}</p></div></div><p>{modal.bio}</p><h4>Skills</h4><div className="tags">{(modal.skills||[]).map(s=><span className="tag" key={s}>{s}</span>)}</div>{modal.interests?.length > 0 && <><h4>Interests</h4><div className="tags">{modal.interests.map(s=><span className="tag" key={s}>{s}</span>)}</div></>}<div className="looking-box"><b>Looking for</b><p>{modal.looking_for||"Open to meeting new people and collaborating."}</p></div><button className="primary-button full-width" onClick={()=>{setModal(null);setNotice("Connection requests are coming in the next version.")}}> <MessageCircle size={16}/> Interested in connecting</button></>}
    </div></div>}

    <ChatPanel key={authToken} open={chatOpen} onClose={()=>setChatOpen(false)} token={authToken} onAuthError={expireSession}/>
  </div>;
}

export default App;
