import type { Metadata, Viewport } from "next";
import { Nav, Footer } from "@/components/nav";
import { NavigationProgress } from "@/components/navigation-progress";
import { FeedbackButton } from "@/components/feedback-button";
import { getTheme } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.org"),
  title: {
    default: "PyLabs | Learn Python by Writing It",
    template: "%s · PyLabs",
  },
  description:
    "A complete beginner-to-confident Python course: 29 lessons, 290+ quiz questions, graded interactive exercises and a full method reference, running real CPython in your browser.",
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
    url: "https://pylabs.org",
    siteName: "PyLabs",
    title: "PyLabs | Learn Python by Writing It",
    description:
      "Interactive in-browser Python course with 29 lessons, 290+ quizzes, graded coding exercises, and instant execution.",
  },
  twitter: {
    card: "summary_large_image",
    title: "PyLabs | Learn Python by Writing It",
    description:
      "Interactive in-browser Python course with 29 lessons, 290+ quizzes, graded coding exercises, and instant execution.",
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
      "@id": "https://pylabs.org/#website",
      "url": "https://pylabs.org",
      "name": "PyLabs",
      "description":
        "Learn Python by Writing It — 29 interactive lessons, 290+ quizzes, and instant in-browser code execution.",
      "publisher": {
        "@type": "Person",
        "name": "Mahadi Hasan",
        "url": "https://mahadi.net",
      },
    },
    {
      "@type": "Course",
      "@id": "https://pylabs.org/#course",
      "name": "Python from Scratch: Beginner to Confident Developer",
      "description":
        "Comprehensive interactive Python course covering fundamentals, data structures, control flow, functions, OOP, and real-world projects with in-browser execution.",
      "provider": {
        "@type": "EducationalOrganization",
        "name": "PyLabs",
        "url": "https://pylabs.org",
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
  const theme = await getTheme();
  return (
    <html
      lang="en"
      className={theme === "dark" ? "dark" : undefined}
      data-scroll-behavior="smooth"
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className="min-h-dvh antialiased dot-grid-bg"
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg"
        >
          Skip to content
        </a>
        <NavigationProgress />
        <Nav />
        <main
          id="main"
          className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10"
        >
          {children}
        </main>
        <Footer />
        <FeedbackButton />
      </body>
    </html>
  );
}
