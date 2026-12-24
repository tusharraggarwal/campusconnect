// Keep this in step with what the backend actually stores and sends.
const CONTACT_EMAIL = "peers.campusconnect@gmail.com";

const SECTIONS = [
  ["What we store", "Your name, college email and password (scrambled, so it can't be read back). Your profile: course, year, about you, skills, interests, goals, what you're looking for and avatar. Your connection requests, blocks and reports."],
  ["Why", "To check you're an IILM student, show your profile to classmates, suggest matches and connect you."],
  ["Who can see it", "Logged-in students can see your profile. Your email is shown only to people you're connected with. The person running CampusConnect can see stored data, including reports."],
  ["Services we use", "Vercel hosts the site, Render runs the server, Neon stores the database, Brevo sends emails and Google Fonts supplies the fonts. When you use Ask AI, your message and your name, skills, interests and goals are sent to Groq."],
  ["On your device", "Your browser keeps you logged in and remembers light or dark mode. We don't use advertising or tracking cookies."],
  ["Deleting your data", "Settings, then Delete account, removes your account, profile, connections, blocks and reports involving you. Copies of emails already sent, including report alerts, are not recalled."],
];

export default function PrivacyNotice() {
  return <div className="privacy">
    {SECTIONS.map(([title, text]) => <section key={title}><h4>{title}</h4><p>{text}</p></section>)}
    <section><h4>Contact</h4><p>Questions or complaints about your data: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p></section>
  </div>;
}
