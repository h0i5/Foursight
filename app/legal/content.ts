/**
 * The Terms of Service and Privacy Policy, as data, so both pages share one layout and the
 * wording can change without touching markup. Inline `code` is written with backticks.
 * Keep them in line with what the site and server actually do.
 */
export type Item = string | { lead: string; text: string };
export type Block = { p: string } | { list: Item[] };
export type LegalSection = { id: string; title: string; blocks: Block[] };
export type LegalDoc = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const CONTACT = "hello@harshiyer.in";

export const TERMS: LegalDoc = {
  title: "Terms of Service",
  updated: "13 December 2026",
  intro:
    "Foursight is a free paper trading site for NSE stocks, run by Harsh Iyer as a personal, open-source project. By using it, you agree to these terms.",
  sections: [
    {
      id: "practice-money",
      title: "Practice money only",
      blocks: [
        {
          p: "Balances are virtual. They have no value and can't be withdrawn. No order reaches an exchange or a broker. We may reset or correct balances.",
        },
      ],
    },
    {
      id: "not-advice",
      title: "Not investment advice",
      blocks: [
        {
          p: "Nothing on Foursight is investment advice. Market data comes from public sources and may be delayed or wrong.",
        },
      ],
    },
    {
      id: "account",
      title: "Your account",
      blocks: [
        {
          p: "You must be 18 or older. You're responsible for your account, including apps and API keys you connect to it. Don't abuse Foursight, get around its limits, or use it for anything illegal. We may suspend accounts that do.",
        },
      ],
    },
    {
      id: "no-warranty",
      title: "No warranty",
      blocks: [
        {
          p: "Foursight is provided as is. To the extent the law allows, we aren't liable for any loss from using it.",
        },
      ],
    },
    {
      id: "changes",
      title: "Changes and law",
      blocks: [
        {
          p: "We may update these terms, and the date above shows the latest version. Indian law applies, and courts in Mumbai have jurisdiction.",
        },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: `Questions or account deletion: ${CONTACT}.` }],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  title: "Privacy Policy",
  updated: "15 December 2026",
  intro:
    "Foursight collects only what it needs to run your practice account. We don't sell your data or show ads. Foursight is run by Harsh Iyer, under India's Digital Personal Data Protection Act, 2023.",
  sections: [
    {
      id: "what-we-collect",
      title: "What we collect",
      blocks: [
        {
          p: "Your username, email and password if you set one (stored only as a hash), or your name, email and photo link from Google sign-in. Sign-in codes we email you are stored only as a hash and deleted within two days. Your profile, practice trades, watchlist and connected apps. Your IP address is used briefly for sign-in limits and bot checks, and isn't stored.",
        },
      ],
    },
    {
      id: "cookies",
      title: "Cookies",
      blocks: [
        {
          p: "Sign-in cookies keep you signed in for up to 7 days, and a few settings are saved in your browser. No tracking cookies. Umami and Vercel Analytics count visits and clicks without cookies or personal details.",
        },
      ],
    },
    {
      id: "sharing",
      title: "Who sees it",
      blocks: [
        {
          p: "Cloudflare, Vercel, Umami, Google (for sign-in) and Amazon SES (for email, sign-in codes included) run parts of Foursight. Your leaderboard entry is public unless you hide it in Settings. Apps you connect see what you allow.",
        },
      ],
    },
    {
      id: "your-rights",
      title: "Your choices",
      blocks: [
        {
          p: "You can change most details in Settings. We may email you about new features; every email has an unsubscribe link, and you can also turn them off in Settings. To see, correct or delete your data, email us, and we'll reply within 30 days.",
        },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: `Privacy questions and data requests: ${CONTACT}.` }],
    },
  ],
};
