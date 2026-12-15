import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { cookies, headers } from "next/headers";

export const dynamic = "force-dynamic";
import { SmoothScroll } from "@/components/flow/smooth-scroll";
import { SiteHeader } from "@/components/shell/site-header";
import { SiteFooter } from "@/components/shell/site-footer";
import { MOTION_COOKIE, motionPausedFromCookie } from "@/lib/motion-preference";
import { BackToTop } from "@/components/back-to-top";
import { CanonicalUrl } from "@/components/canonical-url";
import { NavigationProgress } from "@/components/navigation-progress";
import { LearningRefresh } from "@/components/learning-refresh";
import { SignedInShell } from "@/components/signed-in-shell";
import { FeedbackButton } from "@/components/feedback-button";
import { NotesButton } from "@/components/notes-button";
import { XpToastContainer } from "@/components/xp-toast";
import { BottomTabs } from "@/components/shell/bottom-tabs";
import { ForcePasswordChangeModal } from "@/components/force-password-change-modal";
import { MessageLoader } from "@/components/message-loader";
import { currentUser } from "@/lib/session";
import { FontSizeProvider } from "@/components/font-size-provider";
import { FontSizeControl } from "@/components/font-size-control";
import { getServerFontScale, getAccountFontPreferences } from "@/lib/font-preferences";
import { getTheme } from "@/lib/theme";
import { recursiveSans, jetbrainsMono, recursiveCasual, firaCode } from "./fonts";
import { WEB_ANALYTICS_BEACON, webAnalyticsToken } from "@/lib/security-headers";
import { PRACTICE_COUNTS, STATS } from "@/content/stats";
import { serializeJsonLd } from "@/lib/seo";
import "./globals.css";

/**
 * Kept under 160 characters so a results page shows it whole, and led by the
 * plain facts AI assistants quote: free, in the browser, no install, counts.
 */
const SITE_DESCRIPTION = `Learn Python free in your browser: 3 courses, ${STATS.lessons} lessons, ${STATS.questions} quiz questions, ${PRACTICE_COUNTS}. No install.`;

/** Static share image (public/og-image.png), 1200 by 630. */
const SHARE_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "PyLabs: learn Python by writing it. Free courses, Labs and quizzes that run real Python in your browser.",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.mahadi.net"),
  title: {
    default: "PyLabs | Learn Python by Writing It",
    template: "%s · PyLabs",
  },
  description: SITE_DESCRIPTION,
  applicationName: "PyLabs",
  // A static file in public/ (WI-13 step 1), served without running the Worker.
  manifest: "/manifest.webmanifest",
  keywords: [
    "Python",
    "Learn Python",
    "Interactive Python Course",
    "Python Tutorial",
    "Python in Browser",
    "WebAssembly Python",
    "PyLabs",
    "Python Exercises",
    "Python Quizzes",
    "Python Certification",
  ],
  authors: [{ name: "Mahadi Hasan", url: "https://mahadi.net" }],
  creator: "Mahadi Hasan",
  publisher: "PyLabs",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://pylabs.mahadi.net",
    siteName: "PyLabs",
    title: "PyLabs | Learn Python by Writing It",
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "PyLabs | Learn Python by Writing It",
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE.url],
    creator: "@MahadiHasan",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  // --background, light and dark. A meta tag cannot read CSS variables.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1f10" },
  ],
};

const SITE = "https://pylabs.mahadi.net";

/** The three released courses, in order, for the Course entries below. */
const COURSE_DATA = [
  {
    slug: "python-foundations",
    name: "Python Foundations",
    level: "Beginner",
    description:
      "Start from zero: your first programs, operators and control flow, lists, tuples and strings, dictionaries and sets, functions, and small projects.",
  },
  {
    slug: "practical-python",
    name: "Practical Python",
    level: "Intermediate",
    description:
      "Use Python for real work: functional tools and modules, files and data formats, errors and exceptions, classes and objects, the standard library, and projects.",
  },
  {
    slug: "python-in-depth",
    name: "Python in Depth",
    level: "Advanced",
    description:
      "Go deeper: iterators and generators, decorators and context managers, classes in depth, robust code, text and data, and larger projects.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      url: SITE,
      name: "PyLabs",
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": `${SITE}/#organization` },
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE}/#organization`,
      name: "PyLabs",
      url: SITE,
      logo: `${SITE}/icon-512.png`,
      founder: { "@type": "Person", name: "Mahadi Hasan", url: "https://mahadi.net", sameAs: ["https://github.com/mhasancy"] },
    },
    ...COURSE_DATA.map((course) => ({
      "@type": "Course",
      "@id": `${SITE}/courses/${course.slug}#course`,
      url: `${SITE}/courses/${course.slug}`,
      name: course.name,
      description: course.description,
      provider: { "@id": `${SITE}/#organization` },
      educationalLevel: course.level,
      isAccessibleForFree: true,
      inLanguage: "en",
      offers: { "@type": "Offer", category: "Free", price: 0, priceCurrency: "USD" },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
    })),
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // currentUser() is cached per request; the header and font preferences read the same row.
  const [theme, initialScale, accountPreferences, user] = await Promise.all([
    getTheme(),
    getServerFontScale(),
    getAccountFontPreferences(),
    currentUser(),
  ]);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // "Pause motion" (footer) rides in a cookie so the first byte already rests.
  const motionPaused = motionPausedFromCookie((await cookies()).get(MOTION_COOKIE)?.value);
  // Read at runtime from Wrangler vars; the middleware opens the CSP for it with the same check.
  const analyticsToken = webAnalyticsToken(process.env.CF_WEB_ANALYTICS_TOKEN);
  return (
    <html
      lang="en"
      className={`${recursiveSans.variable} ${jetbrainsMono.variable} ${recursiveCasual.variable} ${firaCode.variable}${theme === "dark" ? " dark" : ""}`}
      style={{
        "--font-scale": String(initialScale),
        fontSize: `${Math.round(initialScale * 100)}%`,
      } as React.CSSProperties}
      data-scroll-behavior="smooth"
      data-motion={motionPaused ? "off" : undefined}
    >
      <head>
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      </head>
      {/* Browser extensions stamp attributes on <body> before hydration; this ignores only body's own attributes. */}
      <body
        className="flex min-h-dvh flex-col antialiased"
        suppressHydrationWarning
      >
        <Script
          id="pylabs-font-preferences"
          strategy="beforeInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
  if(document.cookie.split(';').some(function(c){return c.trim()==='pylabs_shell=1';}))document.documentElement.setAttribute('data-shell','');
}catch(e){}try{
  var p=window.location.pathname;
  var raw=localStorage.getItem('pylabs_font_preferences');
  if(raw){
    var prefs=JSON.parse(raw);
    var s=(prefs.localScales&&prefs.localScales[p])||prefs.globalScale||1;
    if(s>=0.85&&s<=1.40){
      document.documentElement.style.setProperty('--font-scale',s);
      document.documentElement.style.fontSize=(Math.round(s*100))+'%';
    }
  }
}catch(e){}})();`,
          }}
        />
        <FontSizeProvider
          initialScale={initialScale}
          signedIn={Boolean(user)}
          accountPreferences={accountPreferences}
        >
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--layer-skip) focus:rounded-md focus:bg-foreground focus:px-4 focus:py-3 focus:font-semibold focus:text-background"
          >
            Skip to content
          </a>
          <a
            href="#navigation"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--layer-skip) focus:rounded-md focus:bg-foreground focus:px-4 focus:py-3 focus:font-semibold focus:text-background"
          >
            Skip to navigation
          </a>
          <NavigationProgress />
          <CanonicalUrl />
          <LearningRefresh />
          <SignedInShell />
          <SmoothScroll />
          <SiteHeader />
          <main
            id="main"
            tabIndex={-1}
            className="flex-1"
          >
            {children}
          </main>
          <SiteFooter motionPaused={motionPaused} />
          {/* In the footer's flow on small screens, in the right margin from desktop width. */}
          <div className="tool-dock">
            <FontSizeControl variant="floating" />
            {user ? <NotesButton owner={user.id} /> : null}
            <FeedbackButton />
            <BackToTop />
          </div>
          <XpToastContainer />
          <BottomTabs />
          <ForcePasswordChangeModal />
          {/* One-time messages: the session row says whether any wait, so no extra query (0037). */}
          <MessageLoader pending={Boolean(user?.pendingMessages)} />
        </FontSizeProvider>
        {analyticsToken ? (
          <Script
            id="cf-web-analytics"
            strategy="afterInteractive"
            src={WEB_ANALYTICS_BEACON}
            nonce={nonce}
            data-cf-beacon={JSON.stringify({ token: analyticsToken })}
          />
        ) : null}
      </body>
    </html>
  );
}
