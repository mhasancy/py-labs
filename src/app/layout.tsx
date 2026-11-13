import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
import { Nav, Footer } from "@/components/nav";
import { BackToTop } from "@/components/back-to-top";
import { CanonicalUrl } from "@/components/canonical-url";
import { NavigationProgress } from "@/components/navigation-progress";
import { LearningRefresh } from "@/components/learning-refresh";
import { FeedbackButton } from "@/components/feedback-button";
import { XpToastContainer } from "@/components/xp-toast";
import { ActiveTimerBar } from "@/components/active-timer-bar";
import { Toaster } from "@/components/ui/toaster";
import { ForcePasswordChangeModal } from "@/components/force-password-change-modal";
import { ForceNameChangeBanner } from "@/components/force-name-change-banner";
import { FontSizeProvider } from "@/components/font-size-provider";
import { FontSizeControl } from "@/components/font-size-control";
import { getServerFontScale, getAccountFontPreferences } from "@/app/actions/font-size";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { WEB_ANALYTICS_BEACON, webAnalyticsToken } from "@/lib/security-headers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.mahadi.net"),
  title: {
    default: "PyLabs | Learn Python by Writing It",
    template: "%s · PyLabs",
  },
  description:
    "A complete beginner-to-advanced Python course: 72 lessons across 12 modules, 1080 interactive quiz questions, 120 graded coding exercises and a full method reference, running real CPython in your browser.",
  applicationName: "PyLabs",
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
    description:
      "Interactive in-browser Python course with 72 lessons across 12 modules, 1080 quizzes, 120 graded coding exercises, and instant execution.",
  },
  twitter: {
    card: "summary_large_image",
    title: "PyLabs | Learn Python by Writing It",
    description:
      "Interactive in-browser Python course with 72 lessons across 12 modules, 1080 quizzes, 120 graded coding exercises, and instant execution.",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#05050a" },
  ],
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://pylabs.mahadi.net/#website",
      "url": "https://pylabs.mahadi.net",
      "name": "PyLabs",
      "description":
        "Learn Python by Writing It — 72 interactive lessons, 1080 quizzes, and instant in-browser code execution.",
      "publisher": {
        "@type": "Person",
        "name": "Mahadi Hasan",
        "url": "https://mahadi.net",
      },
    },
    {
      "@type": "Course",
      "@id": "https://pylabs.mahadi.net/#course",
      "name": "Python from Scratch: Beginner to Confident Developer",
      "description":
        "Comprehensive interactive Python course covering fundamentals, data structures, control flow, functions, OOP, and real-world projects with in-browser execution.",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "PyLabs",
        "url": "https://pylabs.mahadi.net",
      },
      "educationalLevel": "Beginner to Intermediate",
      "isAccessibleForFree": true,
      "inLanguage": "en",
      "hasCourseInstance": {
        "@type": "CourseInstance",
        "courseMode": "online",
        "courseWorkload": "PT15H",
      },
    },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, initialScale, accountPreferences, user] = await Promise.all([
    getTheme(),
    getServerFontScale(),
    getAccountFontPreferences(),
    currentUser(),
  ]);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Read at runtime from Wrangler vars; the middleware opens the CSP for it with the same check.
  const analyticsToken = webAnalyticsToken(process.env.CF_WEB_ANALYTICS_TOKEN);
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-motion="on"
      data-buttons="solid"
      className={theme === "dark" ? "dark m-enter" : "m-enter"}
      style={{
        "--font-scale": String(initialScale),
        fontSize: `${Math.round(initialScale * 100)}%`,
      } as React.CSSProperties}
      data-scroll-behavior="smooth"
    >
      <head>
        <meta name="page-type" content="software" />
        <meta name="site-kind" content="software" />
        <link rel="preload" href="/fonts/figtree-400.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/gabarito-500.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
        <link rel="stylesheet" href="/taste/motion/motion.css" />
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className="flex min-h-dvh flex-col antialiased"
      >
        <Script
          id="pylabs-font-preferences"
          strategy="beforeInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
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
          accountPreferences={accountPreferences}
        >
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg"
          >
            Skip to content
          </a>
          <a
            href="#navigation"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg"
          >
            Skip to navigation
          </a>
          <NavigationProgress />
          <CanonicalUrl />
          <LearningRefresh />
          <Nav />
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
          >
            {children}
          </main>
          <Footer />
          <FeedbackButton />
          <BackToTop />
          <FontSizeControl variant="floating" />
          <XpToastContainer />
          {user ? <ActiveTimerBar /> : null}
          <Toaster />
          <ForcePasswordChangeModal />
          <ForceNameChangeBanner
            forceRequired={Boolean(user?.forceNameChange)}
            currentName={user?.name ?? ""}
          />
        </FontSizeProvider>
        <Script id="pylabs-hero-entrance" strategy="afterInteractive" nonce={nonce}>
          {"setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)"}
        </Script>
        <Script src="/taste/motion/motion.js" type="module" strategy="afterInteractive" nonce={nonce} />
        <Script src="/taste/moments/moments.js" type="module" strategy="afterInteractive" nonce={nonce} />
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
