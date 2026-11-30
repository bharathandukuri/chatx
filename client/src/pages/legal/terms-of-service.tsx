import { Link } from "react-router-dom";
import {
  LegalPageShell,
  type LegalSectionItem,
} from "@/components/legal/LegalPageShell";

const TERMS_SECTIONS: LegalSectionItem[] = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    content: (
      <>
        <p>
          By creating an account or accessing <strong>ChatX</strong>, you agree
          to be bound by these Terms of Service and our{" "}
          <Link
            to="/privacy"
            className="font-medium text-primary underline underline-offset-4"
          >
            Privacy Policy
          </Link>
          . If you do not agree with these terms, please do not use the service.
        </p>
        <p>
          You must provide accurate registration details, verify your email
          address before signing in, and be legally permitted to use online
          messaging services in your jurisdiction.
        </p>
      </>
    ),
  },
  {
    id: "accounts-and-security",
    title: "Accounts, Sessions & Security",
    content: (
      <>
        <p>
          You are responsible for safeguarding your account credentials and all
          activity performed through your signed-in sessions.
        </p>
        <ul>
          <li>
            Keep your password confidential and consider enabling{" "}
            <strong>Two-Factor Authentication (2FA)</strong> via authenticator
            app (TOTP) or email OTP in Settings.
          </li>
          <li>
            You can inspect active devices and revoke individual or all other
            sessions from your Sessions settings at any time.
          </li>
          <li>
            Notify administrators immediately if you suspect unauthorized access
            to your account.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use & Community Conduct",
    content: (
      <>
        <p>
          ChatX is designed for direct messaging and group communication. You
          agree not to misuse the platform or interfere with other users.
          Specifically, you must not:
        </p>
        <ul>
          <li>
            Send spam, automated bulk messages, phishing attempts, malware, or
            deceptive links.
          </li>
          <li>
            Harass, threaten, impersonate, or dox other participants, or share
            illegal content.
          </li>
          <li>
            Attempt to bypass rate limits, authentication checks, session
            controls, or upload restrictions.
          </li>
        </ul>
        <p>
          Users may block accounts or submit safety reports inside ChatX. We
          reserve the right to restrict or terminate accounts that violate these
          rules.
        </p>
      </>
    ),
  },
  {
    id: "user-content",
    title: "Your Messages & Uploaded Media",
    content: (
      <>
        <p>
          You retain ownership of the text messages, profile avatars, and media
          attachments you send or upload through ChatX.
        </p>
        <p>
          To operate the service, you grant ChatX a limited, non-exclusive
          license to store, process, and deliver your messages and attachments to
          the recipients in the conversations you participate in. When you edit
          or delete a message—or delete a conversation as a permitted
          participant or group admin—associated media files are removed from
          storage.
        </p>
      </>
    ),
  },
  {
    id: "groups-and-moderation",
    title: "Group Conversations & Admin Rules",
    content: (
      <ul>
        <li>
          Group admins can update group details, add or remove participants,
          promote other members to admin, or delete the group.
        </li>
        <li>
          If the last admin leaves a group (or deletes their account) while
          other members remain, admin privileges automatically transfer to the
          longest-standing remaining member.
        </li>
        <li>
          When the final member leaves a group, the group, its message history,
          and its attachments are permanently deleted.
        </li>
      </ul>
    ),
  },
  {
    id: "termination",
    title: "Account Deletion & Service Changes",
    content: (
      <>
        <p>
          You may permanently delete your account at any time from{" "}
          <strong>Settings → Account → Delete Account</strong>. Details on what
          data is erased or retained anonymously in group threads are explained in
          our{" "}
          <Link
            to="/privacy"
            className="font-medium text-primary underline underline-offset-4"
          >
            Privacy Policy
          </Link>
          .
        </p>
        <p>
          We may update features, security controls, or these Terms from time to
          time. Continued use of ChatX after updated Terms are posted indicates
          your acceptance of the revised Terms.
        </p>
      </>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers & Limitation of Liability",
    content: (
      <p>
        ChatX is provided on an &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo; basis without warranties of uninterrupted delivery or
        fitness for a particular purpose. To the fullest extent permitted by
        law, ChatX and its maintainers are not liable for indirect, incidental,
        or consequential damages arising from your use of the service.
      </p>
    ),
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      activePage="terms"
      title="Terms of Service"
      subtitle="The rules, responsibilities, and guidelines that govern using ChatX for direct messages, groups, and media sharing."
      lastUpdated="November 30, 2026"
      sections={TERMS_SECTIONS}
    />
  );
}
