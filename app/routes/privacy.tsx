import { Link } from "react-router-dom";
import { OPERATOR, PRIVACY_UPDATED, SUPPORT_EMAIL } from "../lib/legal";

export function meta() {
  return [{ title: "Privacy Policy · Pythia" }];
}

export default function Privacy() {
  return (
    <main className="min-h-screen bg-gray-900 p-4 text-gray-200 sm:p-8">
      <article className="mx-auto max-w-2xl space-y-5 rounded-xl bg-gray-800 p-8 leading-relaxed">
        <h1 className="font-serif text-3xl font-bold text-white">Pythia Privacy Policy</h1>
        <p className="text-sm text-gray-400">Last updated: {PRIVACY_UPDATED}</p>
        <p>
          Pythia (the website and the iOS app) is operated by {OPERATOR} (“we”). This policy explains what we
          collect, why, and the choices you have.
        </p>

        <h2 className="text-xl font-semibold text-white">What we collect</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Your email address and password, which our authentication provider stores (passwords are hashed).</li>
          <li>Birth details (date, time and place you type in) and labels for the charts you save.</li>
          <li>The questions you ask and Pythia’s answers, if you save the conversation.</li>
          <li>Files or images you choose to attach to a question.</li>
          <li>A daily count of questions, used to apply usage limits.</li>
          <li>Your profile, if you create one: display name, bio, what you’re looking for, and which saved chart is you.</li>
          <li>Chart comparisons, releasing reports and horoscopes you make, so you can see them again later.</li>
          <li>If you subscribe to Pythia Plus: your subscription’s status and end date. We never see your full card number.</li>
        </ul>
        <p>We don’t collect your device’s location, contacts or advertising identifier, and we don’t use analytics or advertising trackers.</p>

        <h2 className="text-xl font-semibold text-white">How we use it</h2>
        <p>
          Only to run Pythia: to sign you in, calculate charts, answer your questions and show your history. We
          don’t sell your data, show ads or track you across other apps and websites.
        </p>

        <h2 className="text-xl font-semibold text-white">Public profiles</h2>
        <p>
          Profiles are private unless you choose to make yours public. A public profile shows other signed-in Pythia
          members your display name, bio, what you’re looking for and your full birth chart, including your birth date,
          time and place, and lets them compare their charts with yours. When someone does, both charts are sent to the
          AI provider to write the comparison. You can make your profile private again at any time.
        </p>

        <h2 className="text-xl font-semibold text-white">Meet people and messages</h2>
        <p>
          Members with a public profile appear in Meet people, where other signed-in members can find them and send
          direct messages. Messages are stored on our server so both people can read them, and are not end-to-end
          encrypted. You can block anyone, or report a person or message from the conversation; reports are reviewed by
          us and may lead to removal. Blocking hides you from each other and stops messages. Deleting your account
          deletes your messages, blocks and reports you made.
        </p>

        <h2 className="text-xl font-semibold text-white">Service providers</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li><strong>Supabase</strong>: account sign-in and authentication.</li>
          <li>
            <strong>Google Cloud Vertex AI (Gemini)</strong>: receives your question, the chart details you include
            and any attachments to generate an answer. Google doesn’t use this data to train its models.
          </li>
          <li><strong>Stripe</strong>: takes Pythia Plus payments on the website and receives your email address and payment details.</li>
          <li><strong>Apple</strong>: takes Pythia Plus payments in the iPhone app. Apple tells us whether your subscription is active and when it ends, not your payment details.</li>
          <li><strong>Pythia’s server</strong> (run by us): hosts the website and stores your saved charts and chat history.</li>
        </ul>
        <p>The iOS app asks for your consent before your first question is sent to the AI provider.</p>

        <h2 className="text-xl font-semibold text-white">Encrypted chats</h2>
        <p>
          If you turn on chat encryption, saved conversations are encrypted on your device with a key derived from
          your passphrase. We can’t read them. Each question is still sent to the AI provider so it can be answered.
        </p>

        <h2 className="text-xl font-semibold text-white">Retention and deletion</h2>
        <p>
          We keep your data until you delete it. You can delete individual charts and conversations in the app. To
          delete your whole account, open the iOS app and choose <strong>Account → Delete account</strong>, or email
          us from your account’s address. This permanently removes your account, profile, saved charts, comparisons, chats and
          encryption keys.
        </p>

        <h2 className="text-xl font-semibold text-white">Children</h2>
        <p>Pythia isn’t directed to children under 13, and we don’t knowingly collect their data.</p>

        <h2 className="text-xl font-semibold text-white">Changes and contact</h2>
        <p>
          We’ll update this page if our practices change. Questions or requests:{" "}
          <a className="text-indigo-300 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
        <p><Link className="text-indigo-300 underline" to="/support">Support</Link> · <Link className="text-indigo-300 underline" to="/home">Pythia home</Link></p>
      </article>
    </main>
  );
}
