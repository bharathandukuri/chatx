import { Link } from "react-router-dom";
import {
  LegalPageShell,
  type LegalSectionItem,
} from "@/components/legal/LegalPageShell";

const PRIVACY_SECTIONS: LegalSectionItem[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    content: (
      <>
        <p>
          We collect only the information needed to provide real-time
          messaging, protect accounts, and support your settings:
        </p>
        <ul>
          <li>
            <strong>Account &amp; Profile Details:</strong> Your name, email
            address, unique username handle, bio, optional date of birth, and
            avatar image.
          </li>
          <li>
            <strong>Messages &amp; Media:</strong> Text messages, replies, emoji
            reactions, read receipts, conversation membership, and uploaded
            attachments or group avatars.
          </li>
          <li>
            <strong>Security &amp; Session Metadata:</strong> Hashed passwords,
            verification/reset token hashes, 2FA secrets (if enabled), and
            session device logs (browser/user-agent, IP address, and timestamps).
          </li>
          <li>
            <strong>Safety Records:</strong> Blocked user lists and abuse
            reports you submit or are referenced in.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-data",
    title: "How We Use & Share Information",
    content: (
      <>
        <p>
          We use your data strictly to run and secure ChatX. We{" "}
          <strong>do not sell</strong> your personal information or display
          third-party advertising.
        </p>
        <ul>
          <li>
            <strong>Real-Time Delivery:</strong> Messages, reactions, typing
            state, and read receipts are delivered to participants in the
            relevant DM or group conversation.
          </li>
          <li>
            <strong>Transactional Emails:</strong> Verification links, email
            change confirmations, password resets, and 2FA codes are sent using
            our transactional email delivery provider.
          </li>
          <li>
            <strong>Abuse Prevention:</strong> Enforcing block lists, rate
            limits, and investigating safety reports.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies-and-sessions",
    title: "Cookies, Tokens & Local Storage",
    content: (
      <>
        <p>
          ChatX keeps authentication lightweight and avoids invasive tracking
          cookies:
        </p>
        <ul>
          <li>
            <strong>Refresh Session Cookie:</strong> An <code>httpOnly</code>,{" "}
            <code>SameSite=Lax</code> cookie scoped strictly to{" "}
            <code>/api/auth</code> keeps you signed in across page reloads and
            cannot be read by browser JavaScript.
          </li>
          <li>
            <strong>In-Memory Access Tokens:</strong> Short-lived access tokens
            remain strictly in application memory and are cleared when you sign
            out or lose session validity.
          </li>
          <li>
            <strong>Local UI Preferences:</strong> Non-sensitive settings such as
            theme mode, notification toggles, and muted conversations are saved
            in browser storage.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "privacy-controls",
    title: "Your Privacy & Visibility Controls",
    content: (
      <>
        <p>
          From <strong>Settings → Privacy &amp; Security</strong>, you control
          what other ChatX users can see and who can contact you:
        </p>
        <ul>
          <li>
            <strong>Online Status &amp; Last Seen:</strong> Choose between{" "}
            <em>Everyone</em>, <em>Shared conversations only</em>, or{" "}
            <em>Nobody</em>.
          </li>
          <li>
            <strong>Read Receipts:</strong> Disable outgoing read receipts at
            any time.
          </li>
          <li>
            <strong>Unknown Contacts &amp; Blocking:</strong> Restrict new DMs
            and group invites to users you already share a conversation with,
            and block accounts whenever needed.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "data-retention-and-deletion",
    title: "Data Retention & Account Deletion",
    content: (
      <>
        <p>
          We keep your account and conversation data while your account remains
          active. When you trigger <strong>Delete Account</strong> in Settings:
        </p>
        <ul>
          <li>
            All active sessions are immediately revoked and the refresh cookie is
            cleared.
          </li>
          <li>
            Your user profile, avatar file, block lists, safety reports, 1-to-1
            DM conversations (including all DM messages and files), and
            single-member groups are permanently deleted.
          </li>
          <li>
            You are removed from shared group conversations; your historical
            group messages remain visible to other group members attributed
            anonymously as <strong>Deleted user</strong> so conversation context
            is preserved without exposing your identity.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "security-and-updates",
    title: "Security Safeguards & Policy Updates",
    content: (
      <>
        <p>
          Passwords, verification tokens, reset tokens, and refresh tokens are
          cryptographically hashed on the server, uploads are MIME-validated, and
          you can inspect or revoke active sessions anytime.
        </p>
        <p>
          If we materially update this Privacy Policy, we will update the{" "}
          <em>Last updated</em> date at the top of this page. For rules on
          acceptable use, please review our{" "}
          <Link
            to="/terms"
            className="font-medium text-primary underline underline-offset-4"
          >
            Terms of Service
          </Link>
          .
        </p>
      </>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      activePage="privacy"
      title="Privacy Policy"
      subtitle="How ChatX handles your profile details, messages, uploaded files, session cookies, and privacy controls."
      lastUpdated="November 30, 2026"
      sections={PRIVACY_SECTIONS}
    />
  );
}
