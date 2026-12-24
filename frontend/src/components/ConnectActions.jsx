import { Mail, MessageCircle } from "lucide-react";

// What you can do about one person, depending on where the two of you stand.
export default function ConnectActions({ link, person, busy, onAction }) {
  const first = person.name.split(" ")[0];
  const button = (label, action, style = "primary-button", icon = null) =>
    <button type="button" className={`${style} full-width`} disabled={busy} data-celebrate={action === "send" || action === "accept" || undefined} onClick={() => onAction(action, person)}>{icon}{label}</button>;

  if (link.state === "accepted") return <div className="connect-box" key="accepted">
    <p><b>You're connected.</b> Say hello by email.</p>
    <a className="primary-button full-width" href={`mailto:${link.email}`}><Mail size={17}/> {link.email}</a>
    <button type="button" className="text-button" disabled={busy} onClick={() => window.confirm(`Remove ${first} from your connections?`) && onAction("remove", person)}>Remove connection</button>
  </div>;
  if (link.state === "incoming") return <div className="connect-box" key="incoming">
    <p><b>{first} wants to connect.</b> Accepting shares your email addresses with each other.</p>
    <div className="connect-pair">{button("Decline", "decline", "outline-button")}{button("Accept", "accept")}</div>
  </div>;
  if (link.state === "outgoing") return <div className="connect-box" key="outgoing">
    <p><b>Request sent.</b> You'll see {first}'s email here once they accept.</p>
    {button("Cancel request", "remove", "outline-button")}
  </div>;
  return <div className="connect-box" key="none">
    {button("Connect", "send", "primary-button", <MessageCircle size={17}/>)}
    <p>Your email is shared only if {first} accepts.</p>
  </div>;
}
