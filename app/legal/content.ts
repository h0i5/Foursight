/**
 * The Terms of Service and Privacy Policy, as data, so both pages share one layout and the
 * wording can change without touching markup. Inline `code` is written with backticks.
 * Keep them in line with what the site and server actually do.
 */
export type Item = string | { lead: string; text: string };
export type Block = { p: string } | { list: Item[] };
export type LegalSection = { id: string; title: string; blocks: Block[] };
export type LegalDoc = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const CONTACT = "[contact email]";

export const TERMS: LegalDoc = {
  title: "Terms of Service",
  updated: "13 December 2026",
  intro:
    "Foursight is a paper trading site for NSE stocks. You trade with practice money at market prices. It's built and run by Harsh Iyer as a personal, open-source project, not a company. By using Foursight you agree to these terms.",
  sections: [
    {
      id: "practice-money",
      title: "Practice money only",
      blocks: [
        {
          list: [
            "Your balance is virtual. It has no cash value and can't be withdrawn, transferred, sold or exchanged for anything.",
            "No order you place reaches an exchange or a broker. Foursight isn't a broker and isn't registered with SEBI.",
            "We may reset or correct balances, holdings or orders, for example after a pricing error or a corporate action.",
          ],
        },
      ],
    },
    {
      id: "not-advice",
      title: "Not investment advice",
      blocks: [
        {
          p: "Nothing on Foursight is investment, tax or legal advice, or a recommendation to buy or sell anything. Practice results don't predict real ones: real trading has fees, taxes, slippage and liquidity limits that Foursight doesn't model. Talk to a SEBI-registered adviser before you invest real money.",
        },
      ],
    },
    {
      id: "market-data",
      title: "Market data",
      blocks: [
        {
          p: "Prices, charts, filings and company details come from public sources (Groww, Yahoo Finance, NSE). They can be delayed, wrong or missing, and corporate actions such as splits may be applied late. That data belongs to its providers. Use it for your own practice, and don't scrape, copy or resell it.",
        },
      ],
    },
    {
      id: "account",
      title: "Your account",
      blocks: [
        {
          list: [
            "You must be 18 or older to make an account.",
            "One account per person. Keep your password and API keys to yourself. You're responsible for what happens in your account, including orders placed by apps and keys you connect.",
            "We may change a username, handle or display name that impersonates someone, is offensive, or misleads.",
          ],
        },
      ],
    },
    {
      id: "apps",
      title: "Apps, agents and API keys",
      blocks: [
        { p: "You can connect AI apps to your account and create API keys. They act as you, with the permissions you approved." },
        {
          list: [
            "Each order records which app or key placed it.",
            "Each connected app trades on Autopilot or waits for your yes in its chat (Confirm in chat). You choose in Settings.",
            "You can disconnect an app or revoke a key at any time in Settings.",
            "Apps and keys can place up to 20 orders a minute and 200 a day. We may change these limits.",
          ],
        },
      ],
    },
    {
      id: "leaderboard",
      title: "Leaderboard",
      blocks: [
        {
          p: "Your handle, display name, avatar pattern, return, profit or loss and number of trades appear on the public leaderboard. You can hide yourself in Settings. The leaderboard has no prizes.",
        },
      ],
    },
    {
      id: "fair-use",
      title: "Fair use",
      blocks: [
        { p: "Don't:" },
        {
          list: [
            "break, overload or probe Foursight, or get around its limits or sign-in checks",
            "use someone else's account, or make extra accounts to climb the leaderboard",
            "use Foursight for anything illegal, or to harass anyone",
          ],
        },
        { p: "We may suspend or close accounts that do." },
      ],
    },
    {
      id: "ending",
      title: "Ending things",
      blocks: [
        {
          p: "You can stop using Foursight at any time. To delete your account, email us (see Contact). We may pause or shut down Foursight, and we'll give notice on the site where we can.",
        },
      ],
    },
    {
      id: "open-source",
      title: "Open source",
      blocks: [
        {
          p: "Foursight's code is open source under the MIT licence on GitHub. The licence covers the code. It doesn't cover the Foursight name and logo, market data, or anyone's account data.",
        },
      ],
    },
    {
      id: "no-warranty",
      title: "No warranty",
      blocks: [
        {
          p: "Foursight is free and provided as is, without any warranty. It may be down, slow or wrong. To the extent the law allows, we aren't liable for any loss that comes from using it, including any real-money decision you make after using it.",
        },
      ],
    },
    {
      id: "changes",
      title: "Changes",
      blocks: [
        {
          p: "We may update these terms. The date at the top shows the latest version, and we'll note big changes on the site. Using Foursight after a change means you accept it.",
        },
      ],
    },
    {
      id: "law",
      title: "Law",
      blocks: [{ p: "These terms are governed by the laws of India. Courts in Mumbai have jurisdiction." }],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: `Questions or requests: ${CONTACT}.` }],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  title: "Privacy Policy",
  updated: "13 December 2026",
  intro:
    "Foursight keeps only what it needs to run your practice account. We don't sell your data, show ads, or use tracking cookies. Foursight is run by Harsh Iyer, who decides how this data is used (the \"data fiduciary\" under India's Digital Personal Data Protection Act, 2023).",
  sections: [
    {
      id: "what-we-collect",
      title: "What we collect",
      blocks: [
        {
          list: [
            { lead: "Account", text: "Username, email and password. Passwords are stored only as one-way hashes, which nobody can read back." },
            { lead: "Google sign-in", text: "If you use it, your email, name, Google account ID and the link to your Google profile photo." },
            { lead: "Profile", text: "Display name, handle, avatar choice and whether you show on the leaderboard." },
            { lead: "Practice trading", text: "Balance, holdings, orders, pending orders, watchlist, and which app or key placed each order." },
            {
              lead: "Connected apps and keys",
              text: "Each app's name and website, the permissions you approved, its Autopilot or Confirm in chat setting, and your keys' names and when they were last used. Keys and app tokens are stored as one-way hashes. Order confirmation codes expire after 10 minutes.",
            },
            {
              lead: "Security checks",
              text: "Your IP address is used briefly to limit sign-in attempts and is passed to Cloudflare Turnstile to check for bots. We don't save it in our database.",
            },
            {
              lead: "Usage",
              text: "Umami counts page visits and a few actions (signing up, a first order, adding to a watchlist, connecting an app, opening filings). It sets no cookies, and these events hold no name, email or account ID.",
            },
          ],
        },
        { p: "We never ask for real money, bank details, PAN, phone number or location." },
      ],
    },
    {
      id: "cookies",
      title: "Cookies and browser storage",
      blocks: [
        {
          list: [
            "`token` keeps you signed in for up to 7 days. `clientID` and `username` tell the site whose account is open.",
            "Your browser also stores your theme, recent searches, a copy of your profile and watchlist for faster loading, and a few layout settings. This stays on your device. You can clear it in your browser at any time.",
          ],
        },
      ],
    },
    {
      id: "how-we-use-it",
      title: "How we use it",
      blocks: [
        {
          p: "To run your account, show the leaderboard, keep Foursight secure, fix bugs, and see which features get used. Not for ads or profiling.",
        },
      ],
    },
    {
      id: "who-can-see-it",
      title: "Who can see it",
      blocks: [
        {
          list: [
            { lead: "Everyone", text: "Your leaderboard entry, unless you hide it in Settings." },
            { lead: "Apps you connect", text: "Your account, within the permissions you approved." },
            {
              lead: "Services that run Foursight",
              text: "Cloudflare (servers, database, bot checks), Vercel (website hosting), Umami (usage counts) and Google (only if you use Google sign-in). Your browser loads company logos from TradingView and Groww, which see your IP address as any image host does.",
            },
            { lead: "Authorities", text: "Only when the law requires it." },
          ],
        },
        { p: "Some of these services store data outside India." },
      ],
    },
    {
      id: "how-long",
      title: "How long we keep it",
      blocks: [{ p: "For as long as your account exists. After you delete it, your data leaves database backups within 30 days." }],
    },
    {
      id: "your-rights",
      title: "Your rights",
      blocks: [
        {
          p: "Under the DPDP Act you can ask to see a summary of your data, correct it, erase it, or name someone to act for you. You can change most of it yourself in Settings. For anything else, email us and we'll reply within 30 days. If you're not satisfied, you can complain to the Data Protection Board of India.",
        },
      ],
    },
    {
      id: "security",
      title: "Security",
      blocks: [
        {
          p: "Hashed passwords and keys, HTTPS everywhere, rate limits and bot checks. No system is perfectly secure. If a breach affects your data, we'll tell you and the Data Protection Board.",
        },
      ],
    },
    {
      id: "children",
      title: "Children",
      blocks: [{ p: "Foursight is for people 18 and older. If we learn that an account belongs to someone younger, we'll delete it." }],
    },
    {
      id: "changes",
      title: "Changes",
      blocks: [{ p: "We'll update the date above when this policy changes, and note big changes on the site." }],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: `Privacy questions, data requests and complaints: ${CONTACT}.` }],
    },
  ],
};
