import { Icon } from "../components/ui";
import { href } from "../lib/router";
import { CONTACT_EMAIL, POLICY_DATE, SITE_NAME } from "../lib/site";

function ContactLine() {
  return (
    <p>
      Questions or a data request? Email{" "}
      <a className="legal-link" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  );
}

export function Privacy() {
  return (
    <div className="page legal-page">
      <header className="page-head">
        <span className="eyebrow">Legal</span>
        <h1>Privacy policy</h1>
        <p>What {SITE_NAME} keeps, why it keeps it and how to remove it. Last updated {POLICY_DATE}.</p>
      </header>

      <article className="panel legal-card">
        <section>
          <h2>Short version</h2>
          <p>
            Your collection stays in this browser first. If you sign in, a copy saves to your account so your other
            devices can load it. We do not sell your data. We use no advertising or tracking cookies.
          </p>
        </section>

        <section>
          <h2>Data saved in your browser</h2>
          <p>
            The tracker saves your collection, want list, notes, custom sets, settings and the time of your last change
            in local storage on this device. It also saves a small marker so the changelog and this notice show only when
            needed. This data stays on your device and is cleared when you clear site data or use the reset tools in
            Settings.
          </p>
        </section>

        <section>
          <h2>Account and community data</h2>
          <p>
            If you create an account or sign in with email, Google or GitHub, Firebase Authentication gives us your email
            address and display name. When you are signed in, we store:
          </p>
          <ul>
            <li>Your account ID, name, email address, join date and last seen date.</li>
            <li>A cloud copy of your collection, want list, notes, custom sets, settings and per-card printing changes for syncing.</li>
            <li>Profile details you add: display name, bio, profile picture, banner, favorite cards, chosen lists and showcases.</li>
            <li>Posts, comments, likes, follows and any custom sets you send to Community.</li>
            <li>A ban record with the reason and date, if the site owner bans your account. You can read your own ban.</li>
          </ul>
          <p>
            Your display name, bio, pictures, favorite cards, showcases, posts, comments, likes, follows and approved
            Community sets are public. Your email address is visible only to you and the site owner. The site owner
            (moderator) can also see your account record, ban record and content to run the site and enforce the terms.
          </p>
        </section>

        <section>
          <h2>Page views</h2>
          <p>
            We count page views by page type and day, without cookies. Each counted view stores only the day, the page
            type and the number one, once per page in each browser session. It stores no IP address, no name and no exact
            time. The site owner can read these rows and the totals; they contain no personal data.
          </p>
        </section>

        <section>
          <h2>Cookies and session storage</h2>
          <p>
            This site sets no cookies for advertising, tracking or analytics. Essential local storage keeps your
            collection and settings. Session storage holds a short-lived marker to avoid counting the same page twice.
            If you sign in, Firebase keeps your sign-in session in this browser's storage so you stay signed in; signing
            out clears that session on this device. Signing in with Google or GitHub opens a window on that provider's
            site, which follows its own privacy policy.
          </p>
        </section>

        <section>
          <h2>Service providers</h2>
          <ul>
            <li>Google Firebase (Google LLC) stores accounts and Firestore data for this site.</li>
            <li>GitHub Pages hosts the site and may keep standard server logs.</li>
            <li>images.pokemontcg.io sends card images to your browser when you view cards.</li>
            <li>TCGplayer opens only when you click a buy link, and then its own terms and privacy policy apply.</li>
          </ul>
          <p>These services receive your IP address and basic request data so they can send content to your browser.</p>
        </section>

        <section>
          <h2>Keeping and deleting data</h2>
          <p>
            Browser data stays until you clear it. Account data and content stay while your account exists. You can
            delete your own posts and comments in the site, and you can export a backup in Settings at any time. To
            delete your account or other content, email the site owner. Deletion cannot be undone, so export a backup
            first.
          </p>
        </section>

        <section>
          <h2>Children</h2>
          <p>
            The site is not directed to children under 13. If a young child has created an account, email the site owner
            so the account and its content can be removed.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <ContactLine />
          <p>
            See also the <a className="legal-link" href={href.terms}>terms of use</a>.
          </p>
        </section>
      </article>
    </div>
  );
}

export function Terms() {
  return (
    <div className="page legal-page">
      <header className="page-head">
        <span className="eyebrow">Legal</span>
        <h1>Terms of use</h1>
        <p>The rules for using {SITE_NAME}. Last updated {POLICY_DATE}.</p>
      </header>

      <article className="panel legal-card">
        <section>
          <h2>Using the site</h2>
          <p>
            By using {SITE_NAME}, you agree to these terms. If you do not agree, do not use the site. You must follow
            the rules of the service that hosts or links to the site.
          </p>
        </section>

        <section>
          <h2>Unofficial fan project</h2>
          <p>
            This is a free, unofficial fan project. It is not affiliated with or endorsed by Nintendo, Creatures, GAME
            FREAK, The Pokémon Company or TCGplayer. Pokémon and its card images are the property of their owners. Card
            data and prices come from open sources and can be out of date or wrong. Prices are a guide, not an offer.
          </p>
        </section>

        <section>
          <h2>Your account</h2>
          <p>
            Keep your password safe. You are responsible for what happens under your account. Tell the site owner if you
            think someone else used it. You can sign out or use the tracker without an account at any time.
          </p>
        </section>

        <section>
          <h2>Content you post</h2>
          <p>
            You keep ownership of the pictures, text and sets you add. You give the site permission to host and show
            that content on the site. Do not post content that is illegal, hateful, harassing, sexual, spam, or that
            breaks another person's rights. Do not share another person's private information. The site owner may remove
            content or ban an account that breaks these rules. Custom sets sent to Community appear only after the site
            owner approves them.
          </p>
        </section>

        <section>
          <h2>Fair use</h2>
          <p>
            Do not try to break, overload or misuse the site, read another person's account, or send automated junk. Do
            not use the site in a way that breaks the law.
          </p>
        </section>

        <section>
          <h2>Your collection and backups</h2>
          <p>
            The tracker saves your data in this browser first and syncs it when you sign in. Sync can fail and devices
            can lose data. Export a backup in Settings from time to time. The site owner is not responsible for lost
            data.
          </p>
        </section>

        <section>
          <h2>Links to other sites</h2>
          <p>
            Buy links open TCGplayer. Card images come from images.pokemontcg.io. Other sites have their own terms and
            privacy policies.
          </p>
        </section>

        <section>
          <h2>Availability and changes</h2>
          <p>
            The site is provided as it is, with no promise that it will always be available or free of errors. Features
            can change or stop. These terms can change; the date at the top shows the latest version. If you keep using
            the site after a change, you accept the new terms.
          </p>
        </section>

        <section>
          <h2>Ending use</h2>
          <p>
            You can stop using the site at any time and clear your browser data. The site owner can suspend or remove
            accounts or content that break these terms.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <ContactLine />
          <p>
            See also the <a className="legal-link" href={href.privacy}>privacy policy</a>.{" "}
            <a className="legal-link" href={href.home}>
              <Icon name="left" size={13} /> Back to the tracker
            </a>
          </p>
        </section>
      </article>
    </div>
  );
}
