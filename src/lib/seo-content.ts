/**
 * Written content for category pages, so each one answers what people search for
 * ("hire a freelance web developer from India", "logo designer freelance"...) in its own words.
 */
export type CategoryCopy = {
  /** The phrase the page is about, used in the title and the main heading. */
  headline: string;
  /** Two or three sentences introducing the category. */
  intro: string;
  /** Typical work people hire for in this category. */
  skills: string[];
};

export const CATEGORY_COPY: Record<string, CategoryCopy> = {
  development: {
    headline: "Hire freelance developers from India",
    intro:
      "Find web developers, backend engineers and DevOps specialists for websites, web apps, APIs and cloud work. Compare fixed-price services or post your project and receive proposals, then pay only when you approve the delivery.",
    skills: ["Website development", "React and Next.js", "Node.js and Python backends", "WordPress and Shopify", "APIs and integrations", "DevOps and cloud"],
  },
  design: {
    headline: "Hire freelance designers from India",
    intro:
      "Work with graphic designers, UI/UX designers and illustrators for logos, brand identities, app screens and marketing visuals. Every order includes clear delivery dates and revisions agreed up front.",
    skills: ["Logo and brand identity", "UI/UX and app design", "Website design", "Illustration", "Social media graphics", "Packaging and print"],
  },
  writing: {
    headline: "Hire freelance writers from India",
    intro:
      "Get blog posts, website copy, product descriptions and technical documentation written by experienced freelance writers and editors. Share your brief, compare offers and approve the text before you pay.",
    skills: ["Blog and article writing", "Website and landing page copy", "SEO content", "Technical writing", "Editing and proofreading", "Product descriptions"],
  },
  marketing: {
    headline: "Hire freelance digital marketers from India",
    intro:
      "Grow your traffic and sales with freelance specialists in SEO, Google and Meta ads, social media and email marketing. Start with a one-off audit or hire for an ongoing campaign.",
    skills: ["SEO audits and optimisation", "Google Ads", "Meta and Instagram ads", "Social media management", "Email marketing", "Growth strategy"],
  },
  video: {
    headline: "Hire freelance video editors and animators from India",
    intro:
      "Find video editors, motion designers and animators for YouTube videos, reels, ads and explainer videos. Agree on length, style and revisions before the work starts.",
    skills: ["Video editing", "YouTube and reels editing", "Motion graphics", "2D and 3D animation", "Explainer videos", "Subtitles and captions"],
  },
  audio: {
    headline: "Hire freelance voice-over artists and audio engineers from India",
    intro:
      "Book voice-over artists, podcast editors and sound engineers for ads, videos, podcasts and music. Hear samples on their profiles and order a fixed-price service in a few clicks.",
    skills: ["Voice-over in English and Indian languages", "Podcast editing", "Mixing and mastering", "Sound design", "Jingles and background music", "Audio clean-up"],
  },
  business: {
    headline: "Hire freelance virtual assistants and business consultants from India",
    intro:
      "Delegate admin, research and operations to virtual assistants, or get advice from freelance business consultants. Hire for a single task or an ongoing monthly service.",
    skills: ["Virtual assistance", "Data entry", "Market research", "Customer support", "Business plans", "Bookkeeping support"],
  },
  data: {
    headline: "Hire freelance data analysts and data scientists from India",
    intro:
      "Turn your data into decisions with freelance analysts, dashboard builders and machine-learning engineers. Projects range from a single Excel model to full analytics pipelines.",
    skills: ["Data analysis", "Excel and Google Sheets", "Power BI and Tableau dashboards", "SQL", "Machine learning", "Web scraping"],
  },
  translation: {
    headline: "Hire freelance translators from India",
    intro:
      "Translate and localise websites, apps and documents with freelance translators fluent in English, Hindi, Tamil, French and many other languages.",
    skills: ["English ↔ Hindi translation", "Tamil, Telugu and other Indian languages", "French and European languages", "Website and app localisation", "Subtitle translation", "Document translation"],
  },
  mobile: {
    headline: "Hire freelance mobile app developers from India",
    intro:
      "Build iOS, Android and cross-platform apps with freelance mobile developers experienced in Flutter, React Native, Swift and Kotlin, from first prototype to App Store release.",
    skills: ["Flutter apps", "React Native apps", "iOS (Swift)", "Android (Kotlin)", "App UI and prototypes", "App Store and Play Store publishing"],
  },
};

/** Questions people ask before hiring in a category; also published as FAQ structured data. */
export function categoryFaq(name: string): { q: string; a: string }[] {
  const n = name.toLowerCase();
  return [
    {
      q: `How do I hire a ${n} freelancer on Mylance?`,
      a: `Browse the ${n} services above and order a fixed-price package, or post a project describing what you need and compare the proposals freelancers send you. You chat with the freelancer, receive the delivery and approve it inside your order.`,
    },
    {
      q: "Is my payment protected?",
      a: "Yes. You pay when you place the order, and the freelancer is paid only after you approve the delivery. If something goes wrong you can request a revision or open a dispute, which the Mylance team reviews.",
    },
    {
      q: "How much does it cost?",
      a: "Freelancers set their own prices. Clients pay a 5% service fee on projects of €60 or more with a European card or a euro bank transfer. The standard 8% fee applies to smaller projects and other cards. The fee is at least €3, or €4 for a price under €20. You see the exact total before you pay. There is no subscription and joining is free.",
    },
    {
      q: "Which currency do I pay in?",
      a: "You pay in euros, with an estimate in your own currency beside the price. Your bank converts the payment if your card uses another currency. Freelancers receive their earnings in their local currency.",
    },
  ];
}
