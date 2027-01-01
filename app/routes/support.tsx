import { Link } from "react-router-dom";
import { SOURCE_URL, SUPPORT_EMAIL, WEBSITE_SOURCE_URL } from "../lib/legal";

export function meta() {
  return [{ title: "Support · Pythia" }];
}

export default function Support() {
  return (
    <main className="min-h-screen bg-gray-900 p-4 text-gray-200 sm:p-8">
      <article className="mx-auto max-w-2xl space-y-5 rounded-xl bg-gray-800 p-8 leading-relaxed">
        <h1 className="font-serif text-3xl font-bold text-white">Pythia Support</h1>
        <p>
          Need help with Pythia? Email{" "}
          <a className="text-indigo-300 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>{" "}
          and we’ll reply as soon as we can.
        </p>

        <h2 className="text-xl font-semibold text-white">Common questions</h2>
        <dl className="space-y-4">
          <div>
            <dt className="font-semibold text-white">I forgot my password.</dt>
            <dd>
              Use <Link className="text-indigo-300 underline" to="/forgot-password">Reset your password</Link>. The
              email link opens a page where you set a new one, which works on the website and in the app.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-white">How do I delete my account?</dt>
            <dd>
              In the iOS app, tap <strong>Account → Delete account</strong>. This permanently deletes your account,
              saved charts and chats. You can also email us from your account’s address.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-white">How do I cancel Pythia Plus?</dt>
            <dd>
              If you subscribed on the website, open <Link className="text-indigo-300 underline" to="/plus">Pythia Plus</Link> and
              choose <strong>Manage or cancel subscription</strong>. You keep Plus until the end of the month you paid for.
              If you subscribed in the iPhone app, cancel in <a className="text-indigo-300 underline" href="https://apps.apple.com/account/subscriptions">your Apple Account’s subscriptions</a>.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-white">I forgot my encryption passphrase.</dt>
            <dd>
              Use the recovery key you saved when you turned on encryption. We can’t recover encrypted chats
              without it.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-white">Why do answers take a while?</dt>
            <dd>Pythia calculates your chart, then an AI model writes the answer. This usually takes 10–30 seconds.</dd>
          </div>
          <div>
            <dt className="font-semibold text-white">Is Pythia open source?</dt>
            <dd>
              Yes, under the GNU AGPL license. You can read, copy and change the code
              for <a className="text-indigo-300 underline" href={SOURCE_URL}>the server</a> and <a className="text-indigo-300 underline" href={WEBSITE_SOURCE_URL}>the website</a>.
              Pythia uses the Swiss Ephemeris and Stellium for its calculations.
            </dd>
          </div>
        </dl>
        <p><Link className="text-indigo-300 underline" to="/privacy">Privacy policy</Link> · <Link className="text-indigo-300 underline" to="/home">Pythia home</Link></p>
      </article>
    </main>
  );
}
