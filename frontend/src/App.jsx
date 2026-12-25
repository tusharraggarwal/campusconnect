import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Compass, Inbox, Moon, Plus, Search, Settings, Sparkles, Sun, Users, X } from "lucide-react";
import { request } from "./api";
import { demoFallback } from "./demoData";
import StudentCard, { Avatar } from "./components/StudentCard";
import SkillNetwork from "./components/SkillNetwork";
import ProfileView from "./components/ProfileView";
import AuthModal from "./components/AuthModal";
import ProfileForm from "./components/ProfileForm";
import ChatPanel from "./components/ChatPanel";
import MyProfile from "./components/MyProfile";
import PrivacyNotice from "./components/PrivacyNotice";
import RobotIcon from "./components/RobotIcon";
import SettingsPanel from "./components/SettingsPanel";
import ConnectActions from "./components/ConnectActions";
import RequestsList from "./components/RequestsList";
import SafetyActions from "./components/SafetyActions";
import AdminPage from "./components/AdminPage";
import IntroSplash from "./components/IntroSplash";
import { missingField } from "./profileRules";

const TOKEN_KEY = "campusconnect_token";
const THEME_KEY = "campusconnect_theme";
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

const NO_CONNECTIONS = { incoming: [], outgoing: [], accepted: [] };

// Each page has its own address, so refresh and the back button stay where you are.
const PAGES = { home: "Home", discover: "Discover", matches: "Your matches", teammates: "Find teammates", requests: "Requests", profile: "My profile", admin: "Admin" };
// Opening the app with no page in the address lands on the welcome page first.
const pageFromHash = () => PAGES[window.location.hash.replace(/^#\/?/, "")] || "Home";
function go(label) {
  window.location.hash = `/${Object.keys(PAGES).find(key => PAGES[key] === label)}`;
  window.scrollTo(0, 0);
}

function App() {
  const [data,setData] = useState(NO_DATA);
  const [version,setVersion] = useState(0);
  const [active,setActive] = useState(pageFromHash);
  const [search,setSearch] = useState("");
  const [skill,setSkill] = useState("");
  const [theme,setTheme] = useState(()=>document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const [modal,setModal] = useState(null);
  const [chatOpen,setChatOpen] = useState(false);
  const [notice,setNotice] = useState("");
  const [authToken,setAuthToken] = useState(()=>localStorage.getItem(TOKEN_KEY) || "");
  const [currentUser,setCurrentUser] = useState(null);
  const [connections,setConnections] = useState(NO_CONNECTIONS);
  const [linksVersion,setLinksVersion] = useState(0);
  const [busy,setBusy] = useState(false);
  const [blocks,setBlocks] = useState([]);
  // Brand intro plays once per visit (and never for reduced-motion users).
  const [showIntro,setShowIntro] = useState(()=>{
    try {
      return !sessionStorage.getItem("campusconnect_intro") &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch { return false; }
  });
  const introDone = useCallback(()=>{
    try { sessionStorage.setItem("campusconnect_intro","1"); } catch {}
    setShowIntro(false);
  },[]);

  useEffect(()=>{
    const onHash = () => setActive(pageFromHash());
    window.addEventListener("hashchange", onHash);
    return ()=>window.removeEventListener("hashchange", onHash);
  },[]);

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

  useEffect(()=>{
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#fbf8f3" : "#08060e");
    localStorage.setItem(THEME_KEY, theme);
  },[theme]);

  const clearSession = useCallback(()=>{
    localStorage.removeItem(TOKEN_KEY); setAuthToken(""); setCurrentUser(null); setData(NO_DATA); setSkill("");
    setConnections(NO_CONNECTIONS); setBlocks([]); setSearch("");
    window.history.replaceState(null, "", window.location.pathname); setActive("Home");
  },[]);
  const expireSession = useCallback(()=>{ clearSession(); setNotice("Your session expired. Please log in again."); },[clearSession]);

  // Loads the user and campus data, retrying while a sleeping backend wakes up.
  useEffect(()=>{
    // Visitors see the welcome page only. Wake the server so logging in is quicker.
    if (!authToken) { request("/health").catch(()=>{}); return; }
    let cancelled = false, timer;
    async function load(attempt) {
      try {
        const user = await request("/auth/me",{token:authToken});
        const campus = await fetchCampus(authToken);
        if (cancelled) return;
        setCurrentUser(user); setData(campus);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) { expireSession(); return; }
        // Keep what is already on screen; only a first load shows "offline".
        setData(old => old.status === "ready" ? old : {...NO_DATA, status:"offline"});
        if (attempt < 6) timer = setTimeout(()=>load(attempt+1), 10000);
      }
    }
    load(0);
    return ()=>{ cancelled = true; clearTimeout(timer); };
  },[authToken,version,expireSession]);

  // Refreshed on tab changes, when a profile opens and when you come back to the page.
  useEffect(()=>{
    if (!authToken) return;
    let cancelled = false;
    const load = () => Promise.all([request("/connections",{token:authToken}), request("/blocks",{token:authToken})])
      .then(([links, blocked]) => { if (!cancelled) { setConnections(links); setBlocks(blocked); } })
      .catch(err => { if (!cancelled && err.status === 401) expireSession(); });
    load();
    window.addEventListener("focus", load);
    return ()=>{ cancelled = true; window.removeEventListener("focus", load); };
  },[authToken,version,linksVersion,active,modal,expireSession]);

  const { status, profile, recommendations, teammates } = data;
  const signedInNow = Boolean(authToken);
  // Your own profile is left out of the list and the orbit.
  const community = useMemo(()=>signedInNow ? data.students.filter(p=>p.id !== profile?.id) : demoFallback,[signedInNow,data.students,profile]);
  const loading = signedInNow && (!currentUser || status !== "ready");
  const page = !signedInNow ? "Home" : active === "Admin" && !currentUser?.is_admin ? "Discover" : active;
  // A complete profile is required: nothing else is shown until a student has one.
  const needsProfile = signedInNow && !loading && (!profile || missingField(profile) !== null);
  const inApp = signedInNow && !needsProfile;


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
  const myInterests = useMemo(()=>new Set((profile?.interests||[]).map(s=>s.toLowerCase())),[profile]);
  function connect(person) { setModal(person); }
  function openProfile() {
    if (!authToken) { setModal("auth"); setNotice("Please log in before creating your student profile."); return; }
    if (status !== "ready") { setNotice("Still connecting to the server. Please try again in a moment."); return; }
    setModal("profile");
  }
  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");
  function accountDeleted(message) { clearSession(); setModal(null); setNotice(message); }
  function logout() { clearSession(); setModal(null); setNotice("You have been logged out."); }
  function signedIn({access_token,user}) {
    localStorage.setItem(TOKEN_KEY,access_token);
    setData(NO_DATA); setAuthToken(access_token); setCurrentUser(user); go("Home");
    setModal(null); setNotice("Welcome to CampusConnect, "+user.full_name+"!");
  }
  function profileChanged(message) { setModal(null); setNotice(message); setVersion(v=>v+1); }
  function profileFailed(err) {
    if (err.status === 401) { expireSession(); setModal("auth"); }
    else setNotice(err.message);
  }

  async function connectionAction(action, person) {
    const [method, path, done] = {
      send: ["POST", "", "Request sent."], accept: ["POST", "/accept", "You're now connected. Find them in My profile."],
      decline: ["POST", "/decline", "Request declined."], remove: ["DELETE", "", "Removed."],
    }[action];
    setBusy(true);
    try {
      await request(`/connections/${person.id}${path}`, { token: authToken, method });
      setNotice(done);
    } catch (err) {
      if (err.status === 401) { expireSession(); setModal("auth"); }
      else setNotice(err.message);
    } finally { setBusy(false); setLinksVersion(v=>v+1); }
  }
  // Blocking changes who is visible, so reload the campus too.
  async function safetyAction(path, options, done) {
    setBusy(true);
    try {
      await request(path, { token: authToken, ...options });
      setModal(null); setNotice(done); setVersion(v=>v+1);
    } catch (err) {
      if (err.status === 401) { expireSession(); setModal("auth"); }
      else setNotice(err.message);
    } finally { setBusy(false); }
  }
  const block = person => safetyAction(`/blocks/${person.id}`, { method: "POST" }, `${person.name} is blocked.`);
  const report = (person, body) => safetyAction(`/reports/${person.id}`, { method: "POST", body }, "Report sent. Thank you.");
  const unblock = entry => safetyAction(`/blocks/${entry.id}`, { method: "DELETE" }, `${entry.name} is unblocked.`);
  function linkTo(person) {
    for (const state of ["incoming","outgoing","accepted"]) {
      const found = connections[state].find(x=>x.student.id === person.id);
      if (found) return { state, email: found.email };
    }
    return { state: "none" };
  }
  function connectArea(person) {
    const note = text => <div className="connect-box"><p>{text}</p></div>;
    if (!currentUser) return <button className="primary-button full-width" onClick={()=>setModal("auth")}>Log in to connect</button>;
    if (person.id === profile?.id) return note("This is your profile.");
    const link = linkTo(person);
    if (link.state === "none" && !person.connectable) return note("This is a sample profile, so it can't receive requests.");
    if (link.state === "none" && !profile) return <button className="primary-button full-width" onClick={openProfile}>Create your profile to connect</button>;
    return <ConnectActions link={link} person={person} busy={busy} onAction={connectionAction}/>;
  }

  const asCards = matches => matches.map(x=>({...x.student,matchScore:x.score,matchReason:x.reason}));
  const displayList = active==="Your matches" ? asCards(recommendations) : active==="Find teammates" ? asCards(teammates) : active==="Requests" ? [] : filtered;
  const emptyText = active === "Discover" ? "No matches yet. Try another search or add a profile."
    : !profile ? "Create your profile to get personal matches."
    : "No matches yet. Check back as more students join.";
  const pageCopy = {
    "Discover": { title: "Meet your campus", detail: "A growing community of people, skills and ideas." },
    "Your matches": { title: "Your matches", detail: "People whose interests and direction overlap with yours." },
    "Find teammates": { title: "Potential teammates", detail: "People who could bring a missing skill to your project." },
    "Requests": { title: "Requests", detail: "Requests waiting for a reply, from you or from them." },
    "My profile": { title: "My profile", detail: "What classmates see, and the people you're connected with." },
    "Admin": { title: "Admin", detail: "Review reports, suspend accounts and see how the app is used." }
  }[page];

  const tabs = [["Discover",Compass],["Your matches",Sparkles],["Find teammates",Users],["Requests",Inbox]];
  const tabButtons = tabs.map(([label,Icon])=><button key={label} className={page===label?"selected":""} aria-current={page===label?"page":undefined} onClick={()=>go(label)}><Icon size={18}/><span>{label}</span>{label==="Requests" && connections.incoming.length>0 && <b className="badge" aria-label={`${connections.incoming.length} waiting`}>{connections.incoming.length}</b>}</button>);

  return <div className="app-shell">
    {showIntro && <IntroSplash onDone={introDone}/>}
    <div className="backdrop-glow" aria-hidden="true"><i/><i/><div className="floor"/><b className="planet"/><b className="sparkle one"/><b className="sparkle two"/><b className="sparkle three"/><b className="meteor"/><b className="meteor late"/></div>

    <header className="topbar">
      <a className="brand" href="#/home" aria-label="campusconnect home"><img className="brand-mark" src="/logo.svg" alt=""/><span className="brand-name">campus<em>connect</em></span></a>
      {inApp && <nav className="nav-pills" aria-label="Sections">{tabButtons}</nav>}
      <div className="top-actions">
        {signedInNow
          ? <>{inApp && profile && <button className={`me-button ${page==="My profile"?"selected":""}`} aria-label="My profile" title="My profile" aria-current={page==="My profile"?"page":undefined} onClick={()=>go("My profile")}><Avatar person={profile}/><span>Profile</span></button>}
            <button className="ghost-button settings-button" aria-label="Settings" title="Settings" onClick={()=>setModal("settings")}><Settings size={18}/><span>Settings</span></button></>
          : <>
              <button className="icon-button" aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"} title={theme === "light" ? "Dark mode" : "Light mode"} onClick={toggleTheme}>{theme === "light" ? <Moon size={18}/> : <Sun size={18}/>}</button>
              <button className="primary-button compact" onClick={()=>setModal("auth")}>Log in</button>
            </>}
      </div>
    </header>

    <main>
      {loading ? <div className="splash" role="status">
          <img className="brand-mark" src="/logo.svg" alt=""/>
          <p>{status === "offline" ? "The server is waking up. This can take a minute..." : "Loading your campus..."}</p>
          {status === "offline" && <button className="outline-button" onClick={()=>setVersion(v=>v+1)}>Try again</button>}
        </div>
      : needsProfile ? <section className="setup" aria-label="Create your profile">
          <ProfileForm key={currentUser.id} setup profile={profile} token={authToken} onDone={message => { go("Discover"); profileChanged(message); }}
            onError={err => err.status === 409 ? setVersion(v=>v+1) : profileFailed(err)}/>
        </section>
      : page === "Home" ? <>
        <section className="hero">
          <div className="hero-copy">
            <span className="pill"><Sparkles size={14}/> {currentUser ? `Welcome back, ${currentUser.full_name.split(" ")[0]}` : "Built for IILM students"}</span>
            <h1>Find your people.<br/>Make <span>something.</span></h1>
            <p>Teammates, study partners and friends from across campus.</p>
            <div className="hero-actions">
              {signedInNow
                ? <><button className="primary-button" onClick={()=>go("Discover")}><Compass size={18}/> See who's here</button>
                    <button className="outline-button" onClick={openProfile}><Plus size={17}/> {profile ? "Edit your profile" : "Build your profile"}</button></>
                : <><button className="primary-button" onClick={()=>setModal("join")}><Plus size={17}/> Join with your IILM email</button>
                    <button className="outline-button" onClick={()=>setModal("auth")}>Log in</button></>}
            </div>
            {signedInNow && community.length >= 50 && <dl className="hero-stats">
              <div><dt>Students</dt><dd>{community.length}</dd></div>
              <div><dt>Your matches</dt><dd>{recommendations.length}</dd></div>
              <div><dt>Possible teammates</dt><dd>{teammates.length}</dd></div>
            </dl>}
          </div>
          <figure className="hero-visual">
            {community.length > 0
              ? <SkillNetwork students={community} onSelect={signedInNow ? connect : ()=>setModal("join")}/>
              : <div className="network network-empty"><Sparkles size={30}/><span>Classmates will appear here</span></div>}
            <figcaption>{signedInNow ? "Lines connect shared skills. Drag to rotate, tap a face to meet them." : "Sample students. Join to meet real ones."}</figcaption>
          </figure>
        </section>
          {!signedInNow && <ol className="how">
            <li><b>1</b><div><h3>Create your profile</h3><p>Add your skills, interests and what you're looking for.</p></div></li>
            <li><b>2</b><div><h3>Find your people</h3><p>See matches and teammates who bring skills you don't have.</p></div></li>
            <li><b>3</b><div><h3>Connect</h3><p>Send a request. Emails are shared only when it's accepted.</p></div></li>
          </ol>}
        </>
      : <section className="people" id="people">
        <div className="section-head">
          <div><h2>{pageCopy.title}</h2><p>{pageCopy.detail}</p></div>
          {page === "Discover" && (search || skill) && <span className="result-count">{displayList.length} {displayList.length === 1 ? "result" : "results"}</span>}
        </div>
        {page === "Discover" && <div className="filters">
          <label className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search people, skills, interests..." aria-label="Search students"/></label>
          <div className="chips" aria-label="Filter by skill">
            {popularSkills.map(name=><button key={name} className={skill===name?"selected":""} aria-pressed={skill===name} onClick={()=>setSkill(skill===name?"":name)}>{name}</button>)}
          </div>
        </div>}
        {page === "My profile"
          ? profile && <MyProfile profile={profile} email={currentUser?.email} connections={connections} busy={busy} onAction={connectionAction} onOpen={connect}
              onEdit={openProfile} onDiscover={()=>go("Discover")} onRequests={()=>go("Requests")}/>
          : page === "Admin"
          ? <AdminPage token={authToken} onError={profileFailed}/>
          : page === "Requests"
          ? <RequestsList connections={connections} blocks={blocks} onUnblock={unblock} busy={busy} onAction={connectionAction} onOpen={connect}
              emptyText="No pending requests. Your connections are on My profile."/>
          : <div className="student-grid" key={page}>
            {displayList.map((person,index)=><StudentCard key={person.id} index={index} person={person} score={person.matchScore} reason={person.matchReason} mode={page} mySkills={mySkills} myInterests={myInterests} onConnect={connect}/>)}
            {!displayList.length && <div className="empty-state"><Users size={28}/><p>{emptyText}</p></div>}
          </div>}
      </section>}

      <footer><span>campusconnect · Made for curious minds and big ideas.</span><span><button type="button" className="text-button" onClick={()=>setModal("privacy")}>Privacy</button> · © 2026 CampusConnect AI</span></footer>
    </main>

    {inApp && <nav className="tab-bar" aria-label="Sections">{tabButtons}</nav>}

    {notice && <div className="toast" role="status"><Check size={16}/>{notice}<button aria-label="Dismiss" onClick={()=>setNotice("")}><X size={14}/></button></div>}

    {modal && <div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
      <button className="modal-close" aria-label="Close" onClick={()=>setModal(null)}><X size={19}/></button>
      {modal==="auth" || modal==="join" ? <AuthModal startWith={modal==="join" ? "register" : "login"} onSignedIn={signedIn} onNotice={setNotice}/>
        : modal==="settings" ? <SettingsPanel user={currentUser} profile={inApp ? profile : null} token={authToken} theme={theme} onTheme={toggleTheme} onEdit={openProfile} onAdmin={inApp && currentUser?.is_admin ? ()=>{ setModal(null); go("Admin"); } : null} onLogout={logout} onDeleted={accountDeleted} onError={profileFailed}/>
        : modal==="privacy" ? <><h2>Privacy</h2><PrivacyNotice/></>
        : modal==="profile" ? <ProfileForm profile={profile} token={authToken} onDone={profileChanged} onError={profileFailed}/>
        : <ProfileView person={modal}>
            {connectArea(modal)}
            {currentUser && modal.connectable && modal.id !== profile?.id && <SafetyActions key={modal.id} person={modal} busy={busy} onBlock={block} onReport={report}/>}
          </ProfileView>}
    </div></div>}

    {inApp && !chatOpen && <button className="ask-bot" aria-label="Ask Campus AI" title="Ask Campus AI" onClick={()=>setChatOpen(true)}><span><RobotIcon size={46}/></span><b>Ask AI</b></button>}
    <ChatPanel key={authToken} open={chatOpen} onClose={()=>setChatOpen(false)} token={authToken} onAuthError={expireSession}/>
  </div>;
}

export default App;
