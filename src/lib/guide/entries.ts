/**
 * The guide's feature list: one entry for each thing a person can do on
 * PyLabs, with who can use it, where it is and how to use it, step by step.
 *
 * Client-safe: no server imports, no content bundle. Numbers that the app
 * enforces on the server arrive in `GuideLimits` (built in ./limits.ts), and
 * client-safe constants are imported here, so the guide follows the code.
 *
 * Adding a page or a feature? Add or extend an entry here in the same change.
 * tests/guide-coverage.test.ts fails while a page route under src/app, or a
 * header, menu or profile link, has no entry. See CLAUDE.md, "The guide".
 */
import { BATCH_LIMIT_LABEL, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";
import { MAX_FOLDERS, MAX_FOLDER_DEPTH } from "@/lib/drive-folders";
import { WORKSPACE_LOAD } from "@/lib/playground-workspace";
import { MAX_WORKSPACE_BYTES, MAX_WORKSPACE_FILES } from "../../../runner/src/protocol";
import { PUBLIC_LINK_MAX_ACTIVE, PUBLIC_LINK_MAX_BYTES } from "@/lib/public-links";
import { FREEZE_EVERY_DAYS, MAX_FREEZES } from "@/lib/streak";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";

/** Who can use a feature. */
export type GuideAudience = "anyone" | "signed-in" | "teacher" | "admin";

export const AUDIENCE_LABEL: Record<GuideAudience, string> = {
  anyone: "Anyone, no ID needed",
  "signed-in": "Needs a free ID",
  teacher: "Class teachers",
  admin: "Site admin only",
};

export type GuideLink = { href: string; label: string };

export type GuideEntry = {
  /** Unique, used as the anchor `#f-<id>`. Lowercase words and hyphens. */
  id: string;
  /** One of GUIDE_AREAS[].id. */
  area: string;
  title: string;
  who: GuideAudience;
  /** What it does, in one or two plain sentences. */
  what: string;
  /** How to use it, one action a line. */
  steps: string[];
  /** Where to find it. The first link is the main page. */
  links: GuideLink[];
  /**
   * The page routes this entry explains, as folders under src/app with route
   * groups removed, for example "/courses/[course]". The coverage test reads them.
   */
  routes: string[];
  /** Keyboard keys, shown as a list, for example "Ctrl+Enter: run". */
  keys?: string[];
  /** One extra helpful line. */
  tip?: string;
};

export type GuideArea = { id: string; title: string; lede: string };

/** Numbers enforced on the server, passed in by the guide page. */
export type GuideLimits = {
  storageMb: number;
  uploadsPerHour: number;
  classesTaught: number;
  classesJoined: number;
  classMembers: number;
  classNameMax: number;
  classFileShares: number;
  classNoteShares: number;
  classAssignments: number;
  assignmentNoteMax: number;
  shareCommentMax: number;
};

export const GUIDE_AREAS: GuideArea[] = [
  { id: "area-start", title: "Start here", lede: "Make an ID, sign in, get back in, and find your way around." },
  { id: "area-learn", title: "Learn", lede: "Courses, lessons and everything you can do inside a lesson." },
  { id: "area-practice", title: "Practise", lede: "The Lab, hints, flashcards and spaced review." },
  { id: "area-quizzes", title: "Quizzes and exams", lede: "Lesson quizzes, module exams, final exams and placement exams." },
  { id: "area-code", title: "Code and files", lede: "The playground, sharing programs, your Drive and your notes." },
  { id: "area-lookup", title: "Look things up", lede: "Search, the Python reference and cheat sheets." },
  { id: "area-progress", title: "Progress and rewards", lede: "Your dashboard, XP, streaks, badges, leaderboards and certificates." },
  { id: "area-classes", title: "Classes", lede: "Join a teacher's class, or run your own class." },
  { id: "area-account", title: "Your account and safety", lede: "Profile, password, ways back in, sessions and privacy." },
  { id: "area-comfort", title: "Comfort and help", lede: "Text size, dark mode, keyboard keys, feedback and reports." },
  { id: "area-admin", title: "For the site admin", lede: "Tools only the PyLabs admin can open. Learners never see these pages." },
];

export function guideEntries(limits: GuideLimits): GuideEntry[] {
  const publicLinkKb = Math.round(PUBLIC_LINK_MAX_BYTES / 1024);
  return [
    // Start here
    {
      id: "home",
      area: "area-start",
      title: "The Home page",
      who: "anyone",
      what: "Shows how a lesson works, the whole course path, what earns XP and what an ID gets you. You can try small Python demos right on the page.",
      steps: [
        "Open the PyLabs Home page.",
        "Under the first screen, Everything here is free has a tile for each part of PyLabs, such as the Playground, Projects and Flashcards. Press a tile to open that part.",
        "Try the demos: run a line, fix a bug, put lines in order.",
        "Press Start lesson 1 to begin, Try Python now to open the playground, or press a course.",
        "Teachers: press I teach a class to see how classes work.",
        "Scroll to What an ID gets you to see what a free ID adds, including flashcards, review and AI hints.",
      ],
      links: [{ href: "/", label: "Home" }],
      routes: ["/"],
    },
    {
      id: "create-id",
      area: "area-start",
      title: "Create a free ID",
      who: "anyone",
      what: "An ID saves your progress, quiz marks, XP, files and notes on any device. It is free and needs no email address and no card.",
      steps: [
        "Press Create a free ID, or open the sign-up page.",
        "Type your first and last name. They appear on certificates.",
        "Choose a username of 4 to 15 small letters, digits, dots, hyphens or underscores, starting with a letter. It cannot be changed later.",
        "Choose a password, type it again, and press Create my ID.",
        "Or press the Google button to sign up with a Google account.",
      ],
      links: [{ href: "/signup", label: "Create an ID" }],
      routes: ["/signup"],
      tip: "Lessons, the Lab and the playground work without an ID. You only need one to save things.",
    },
    {
      id: "sign-in",
      area: "area-start",
      title: "Sign in",
      who: "anyone",
      what: "Sign in with your username or linked email and your password, or with a Google account you linked.",
      steps: [
        "Open the sign-in page.",
        "Type your username or email and your password.",
        "Press Sign in. Your dashboard opens.",
      ],
      links: [{ href: "/signin", label: "Sign in" }],
      routes: ["/signin"],
    },
    {
      id: "forgot-password",
      area: "area-start",
      title: "Forgot your password",
      who: "anyone",
      what: "Get back into your ID with a way back in you set up earlier, or ask the admin for help.",
      steps: [
        "Open the forgot password page and type your username or linked email.",
        "Pick a way back in: answer your two private security questions, or continue with your linked Google account.",
        "If you have neither, ask the administrator. When the request is approved, come back to this page to set a new password.",
        "Choose a new password and type it again.",
      ],
      links: [{ href: "/forgot", label: "Recover your ID" }],
      routes: ["/forgot"],
      tip: PHONE_RECOVERY_ENABLED
        ? "If you verified a phone, you can also get a six-digit code by text."
        : "Text message recovery is paused for now, so set up security questions or Google on your account page.",
    },
    {
      id: "find-your-way",
      area: "area-start",
      title: "Find your way around",
      who: "anyone",
      what: "The header has the main sections, a search box and a Practice and reference menu. Your profile menu holds your own pages. The footer links to everything else.",
      steps: [
        "Use the header links for Courses, Labs, Quizzes and Playground.",
        "Press Ctrl+K (Cmd+K on a Mac) for quick search: type a few letters, then choose a lesson search or a part of PyLabs.",
        "Open Practice and reference (on a smaller screen the button says Practice) for practice (flashcards, review, projects, interview questions), things to look up (reference, cheat sheets), and classes and rankings (classes, the teachers page, the leaderboard), then this guide and certificate checks.",
        "When signed in, press Dashboard in the header (on a wide screen) or open your profile menu for Dashboard, XP and level, Certificates, Account, Files, Your notes and Achievements.",
        "On a phone, the bar at the bottom of the screen has Courses, Labs, Quizzes and Playground. It hides while you type. Open the menu button for everything else.",
        "Press Continue in the header to go back to the last lesson you opened in this browser.",
        "Signed in, Home has quick links under the welcome: Dashboard, Flashcards, Review, Your files and Classes.",
        "On a phone or tablet, open the menu button for Text size too.",
        "When questions are due, a Review link with the number appears in the header.",
        "Open this guide and read What's new at the top to see what changed lately.",
      ],
      links: [
        { href: "/courses", label: "Courses" },
        { href: "/guide", label: "This guide" },
      ],
      routes: ["/guide"],
    },

    // Learn
    {
      id: "courses",
      area: "area-learn",
      title: "Courses and modules",
      who: "anyone",
      what: "The courses run in order, from your first program to advanced Python. Each course has modules, and each module has lessons.",
      steps: [
        "Open Courses. The road at the top shows the three courses in order, with their projects and certificates; every course is open, so start where you need to.",
        "Pick a course.",
        "Pick a module to see its lessons.",
        "Press a lesson to start. Finished lessons get a tick when you are signed in.",
        "Finish every lesson and pass the final exam to get a free certificate. The course page shows the pass mark.",
      ],
      links: [{ href: "/courses", label: "All courses" }],
      routes: ["/courses", "/courses/[course]", "/courses/[course]/[module]"],
      tip: "Every course is open from the start. A placement exam tells you if you are ready for the next one.",
    },
    {
      id: "lesson-page",
      area: "area-learn",
      title: "A lesson page",
      who: "anyone",
      what: "Each lesson has three tabs: Read, Lab and Quiz. Read explains one idea with notes, syntax, examples you can edit and run, common mistakes and a short summary.",
      steps: [
        "Open a lesson and read from the top, or use the section list to jump.",
        "Edit an example and press Run to see what changes.",
        "Switch to Lab to practise, then Quiz to check yourself.",
        "At the end, press Mark complete to save it and earn XP. A few lessons are completed by passing their quiz instead.",
        "At the end, press Practise with flashcards to flip through the quiz questions of the whole module.",
        "Under Explore more on PyLabs, open the reference, projects, the playground or all cheat sheets to go further.",
        "The lesson ends with the list of lessons in its module, so the next one is one tap away.",
      ],
      links: [{ href: "/courses", label: "Pick a lesson" }],
      routes: ["/courses/[course]/[module]/[lesson]"],
    },
    {
      id: "lesson-activities",
      area: "area-learn",
      title: "Activities inside lessons",
      who: "anyone",
      what: "Many lessons have extra activities: Watch it run (step through a program), Guess, Try it, Fix the bug, Inside a line, Picture it (a diagram), Build it (a project), Robot game, Draw with turtle, and Compare.",
      steps: [
        "Look for the activity names in the lesson's section list.",
        "In Watch it run, press Step to move one line at a time and watch the variables.",
        "In Fix the bug, find the mistake, edit the code and press Run.",
        "In Draw, run turtle code and watch the picture appear.",
      ],
      links: [{ href: "/courses", label: "Courses" }],
      routes: [],
    },
    {
      id: "glossary-cheatsheet",
      area: "area-learn",
      title: "Word help and the lesson cheat sheet",
      who: "anyone",
      what: "Tap a highlighted Python word in a lesson to see what it means. Each lesson also has a cheat sheet with one card for each line of code it uses.",
      steps: [
        "Tap a highlighted word in the code or text.",
        "Read the short meaning that opens.",
        "Open the lesson cheat sheet to see every line of code the lesson uses.",
      ],
      links: [{ href: "/courses", label: "Courses" }],
      routes: [],
    },
    {
      id: "offline-app",
      area: "area-learn",
      title: "Read offline and install as an app",
      who: "anyone",
      what: "Lessons you open are saved for reading without internet. You can also install PyLabs on your phone or computer like an app. Python code does not run offline.",
      steps: [
        "Open the lessons you want while you are online.",
        "Later, open them again without internet to read them.",
        "To install, use your browser's Install or Add to Home screen option.",
      ],
      links: [{ href: "/courses", label: "Courses" }],
      routes: [],
      tip: "Offline saving is skipped when your browser's data saver is on.",
    },
    {
      id: "projects",
      area: "area-learn",
      title: "Guided projects",
      who: "anyone",
      what: "Bigger programs built step by step, using what the lessons teach.",
      steps: [
        "Open Projects and pick one. Each project shows a few lines of what the finished program prints, so you can see what you will build.",
        "Follow the steps in its lesson and build the whole program.",
        "Run it in the editor to check it works.",
      ],
      links: [{ href: "/projects", label: "Projects" }],
      routes: ["/projects"],
    },
    {
      id: "interview-questions",
      area: "area-learn",
      title: "Python interview questions",
      who: "anyone",
      what: "Common Python questions with short answers. Each answer links to the lesson that teaches it.",
      steps: [
        "Open Interview questions, and jump to a course with the buttons at the top.",
        "Read a question and its short answer, or press Hide the answers to test yourself and open each answer after you say it.",
        "Follow the link to the lesson to learn more.",
      ],
      links: [{ href: "/interview-questions", label: "Interview questions" }],
      routes: ["/interview-questions"],
    },

    // Practise
    {
      id: "lab",
      area: "area-practice",
      title: "The Lab (Labs)",
      who: "anyone",
      what: "Practice tasks for every lesson and module. You write or fix code, or predict what it prints, and the Lab checks your answer.",
      steps: [
        "Open Labs, then pick a course, a module and a lesson.",
        "Use the filter to choose a task type.",
        "Or press Try it under Today’s challenge at the top of Labs: one task a day, the same for everyone, also shown on your dashboard. It is practice and earns no XP.",
        "Write your code and press Run checks.",
        "For a trace task, fill in the table of values and press Check table.",
        "Want a different kind of practice? Use the Flashcards and Review links at the bottom of Labs.",
      ],
      links: [{ href: "/labs", label: "Labs" }],
      routes: ["/labs", "/labs/[course]", "/labs/[course]/[module]", "/labs/[course]/[module]/[lesson]"],
      tip: "Without an ID you can still check lesson tasks, and your ticks stay only in this browser; they do not move to your ID when you sign in. Hints, answers and module Labs need a free ID. Lab tasks do not give XP; they build skill for the quizzes.",
    },
    {
      id: "lab-help",
      area: "area-practice",
      title: "Hints when you are stuck",
      who: "anyone",
      what: "Each task has written hints. If you are still stuck, you can put the answer's lines in order, show one line at a time, or show the whole answer.",
      steps: [
        "Press Show a hint. Each press shows the next hint.",
        "Still stuck? Choose Arrange the lines, Show the next line, or Show all.",
        "Try the task again yourself after you see a line.",
      ],
      links: [{ href: "/labs", label: "Labs" }],
      routes: [],
      tip: "Signed in, you can press Ask AI for a hint to get a short nudge. You get a few each day. AI can be wrong, so try the written hints too.",
    },
    {
      id: "error-help",
      area: "area-practice",
      title: "What does this error mean?",
      who: "anyone",
      what: "When your code shows an error in the Playground, a lesson or a Lab, a button explains the error in plain words and how to fix it.",
      steps: ["Run your code.", "If an error appears, press What does this mean?", "Read the explanation and fix your code."],
      links: [{ href: "/playground", label: "Playground" }],
      routes: [],
    },
    {
      id: "flashcards",
      area: "area-practice",
      title: "Flashcards",
      who: "anyone",
      what: "Quick cards to remember Python words and ideas. Mark each card as known or still learning. Cards you can answer in your head only: puzzles that need dragging or pairing stay in the quizzes.",
      steps: [
        "Open Flashcards. The first deck opens first; choose another deck, or All modules, from the deck menu.",
        "Read the front, then flip the card.",
        "Mark it Know it or Still learning. Sign in to have Still learning cards come back in your review.",
        "Open a module page and press Flashcards to go straight to that module's deck.",
        "Choose the Python words deck to learn words from the lessons, such as built-in functions: the word is on the front and what it does is on the back. These cards do not go to your review.",
      ],
      links: [{ href: "/flashcards", label: "Flashcards" }],
      routes: ["/flashcards"],
      keys: ["Space or Enter: flip the card", "Left and Right arrows: previous and next card", "1: still learning, 2: know it (after flipping)"],
    },
    {
      id: "review",
      area: "area-practice",
      title: "Spaced review",
      who: "signed-in",
      what: "Quiz questions you missed come back on a schedule, sooner if you miss them again and later when you get them right.",
      steps: [
        "Open Review, or press the Review link in the header when questions are due. Without an ID, Review shows the seven boxes and how long each one waits.",
        "Answer each question.",
        "Read How the schedule works to see when each question returns, and how many of your cards wait in each box.",
      ],
      links: [{ href: "/review", label: "Review" }],
      routes: ["/review"],
    },

    // Quizzes and exams
    {
      id: "lesson-quizzes",
      area: "area-quizzes",
      title: "Lesson quizzes",
      who: "anyone",
      what: "A short quiz after every lesson, with explanations when you finish. Signed in, your quiz is marked, saved and earns XP. Without an ID you can practise it: it is marked, but nothing is saved and no XP is earned.",
      steps: [
        "Open Quizzes, then pick a course, a module and a lesson, or press Quiz on a lesson.",
        "Answer the questions. There is no countdown; submit within one hour of starting.",
        "See your score and the explanations. Retake any time to improve your best score. Each lesson has more questions than one quiz shows, so a retake brings a different mix.",
        "Without an ID, press Practise this quiz. You see your score and the explanations, but nothing is saved and no XP is earned.",
        "Or press Practise these questions as flashcards to try the same questions one card at a time.",
      ],
      links: [{ href: "/quizzes", label: "Quizzes" }],
      routes: ["/quizzes", "/quizzes/[course]", "/quizzes/[course]/[module]", "/quizzes/[course]/[module]/[lesson]"],
    },
    {
      id: "module-exams",
      area: "area-quizzes",
      title: "Module exams",
      who: "signed-in",
      what: "Questions shuffled from every lesson in a module. Answers stay hidden until you finish. Pass with 80% or more.",
      steps: ["Open a module in Quizzes.", "Press Module exam.", "Answer every question, then submit to see your result."],
      links: [{ href: "/quizzes", label: "Quizzes" }],
      routes: ["/quizzes/[course]/[module]/exam"],
    },
    {
      id: "final-exam",
      area: "area-quizzes",
      title: "Course final exam",
      who: "signed-in",
      what: "The last exam of a course. Score 80% or more, and finish every lesson, to get the course certificate.",
      steps: [
        "Open the course in Quizzes and press Take the final exam.",
        "Answer every question and submit within one hour of starting.",
        "If you pass, press Go to your certificate.",
      ],
      links: [{ href: "/quizzes", label: "Quizzes" }],
      routes: ["/quizzes/[course]/final-exam"],
    },
    {
      id: "placement-exam",
      area: "area-quizzes",
      title: "Placement exam",
      who: "signed-in",
      what: "A skill check before you start the next course. It tells you if you are ready. It gives no XP.",
      steps: ["Open the next course in Quizzes.", "Press Placement exam and answer the questions.", "Use your result to start the course, or go back over the course before it."],
      links: [{ href: "/quizzes", label: "Quizzes" }],
      routes: ["/quizzes/[course]/placement-exam"],
    },

    // Code and files
    {
      id: "playground",
      area: "area-code",
      title: "The playground",
      who: "anyone",
      what: "Write and run any Python program in your browser. Programs that ask for input() get a box in the output. If your browser cannot pause a program for input, a box for input lines opens instead: type one answer per line and press Run again. Turtle drawings show up as pictures. You can use import numpy and import matplotlib too; the first run that uses one takes a moment longer while it loads. A chart you show with plt.show() appears under the output, here and in lessons and Labs, up to 4 charts a run, in the colours of the theme you are using. Charts are not saved. Other add-on libraries are not available.",
      steps: [
        "Open Playground, type your code and press Run. Press Stop to end it.",
        "Or pick one of the examples above the editor, such as a chart or a turtle star: it opens as a new file you can change.",
        "Use the minus and plus buttons under the code, beside Text size, to change the code size (press the size to go back to 14px), and drag the line between the panes to resize them.",
        "Press the Full view or Fullscreen button at the top of the Output pane for more space. Full view fills the whole browser window with the code and the output; the same button takes you back.",
        "Each kind of bracket has its own colour, so ( ), [ ] and { } pairs are easy to match, and faint lines show how far each line is indented.",
        "Press New for a blank file, or Reset to go back to the starter code.",
        "Signed in? Press Save to keep the program in your Drive, and click the file name to rename it.",
      ],
      links: [{ href: "/playground", label: "Playground" }],
      routes: ["/playground"],
      keys: ["Ctrl+Enter: run", "Ctrl+S: save to Drive", "F: fullscreen", "Esc: leave full view or fullscreen"],
      tip: "If a file with the same name exists, choose to replace it or press Save a copy.",
    },
    {
      id: "playground-files",
      area: "area-code",
      title: "Read and write a file from Python",
      who: "anyone",
      what: `Press Files in the playground to see the files your program can open, like on a computer: open("passwords.txt"), open("data/scores.csv"), os.listdir() and with blocks all work. Signed in, a program opened from your Drive brings the other files of its Drive folder (and the folders inside it) along: up to ${WORKSPACE_LOAD.files} files, ${WORKSPACE_LOAD.fileKb} KB each and ${WORKSPACE_LOAD.totalMb} MB in all. You can also add files or a whole folder from your computer, up to ${MAX_WORKSPACE_FILES} files and ${MAX_WORKSPACE_BYTES / (1024 * 1024)} MB. Files your program writes or changes appear in the list and stay until you leave the page.`,
      steps: [
        "Open Playground and press Files above the code.",
        "Click a folder to open it. The path above the list shows where you are: press Up or a folder name in the path to go back. Click a .py file to open it in the editor.",
        "Press the add file button to add files from your computer, or the folder button to add a whole folder, into the folder you have open. Press the new folder button to make a folder there.",
        "In your code, open a file by its name, with its folder in front if it is in one, for example open(\"data/scores.csv\").",
        "Press Run. A file your program writes shows in the list with New, a file it changes shows Changed.",
        "Signed in? Press the save button beside a file to keep it in your Drive, in the same folder. Anyone can press Download.",
      ],
      links: [{ href: "/playground", label: "Playground" }],
      routes: [],
      tip: "Files added from your computer stay in your browser: they are not uploaded until you press save.",
    },
    {
      id: "step-through",
      area: "area-code",
      title: "Step through a program",
      who: "anyone",
      what: "Run a program once and watch it one line at a time, with the value of each variable.",
      steps: ["Write or open a program in the playground.", "Press Step through.", "Move forward and back through the lines and watch the variables change."],
      links: [{ href: "/playground", label: "Playground" }],
      routes: [],
    },
    {
      id: "share-link",
      area: "area-code",
      title: "Share a program with a link",
      who: "signed-in",
      what: `Make a read-only link to a program so anyone can see it and open a copy. You can have up to ${PUBLIC_LINK_MAX_ACTIVE} links at a time, each up to ${publicLinkKb} KB of code.`,
      steps: [
        "Save the program to your Drive from the playground.",
        "Open Files and press Share on the Python file, or press the share button in the playground.",
        "Press Make a public link, then Copy link, and send it.",
        "People who open the link see the code and can open a copy in their own playground. Search engines do not list it. Visitors without an ID also see a link to the first lesson.",
        "To show it on another website, such as a school page, press Copy embed code and paste it into that page. It shows the code read-only, with links to run it on PyLabs.",
        "To have it shown under Made by learners on the playground, type a short title and press Ask to show in the gallery. An administrator checks it first, and the gallery shows the title, never your name.",
        "If you change the file after it is approved, it leaves the gallery until you ask again. Press Take it out of the gallery to remove it yourself.",
        "Press Turn off public link to stop it at any time. The embed and the gallery stop showing the code too.",
      ],
      links: [{ href: "/playground", label: "Playground" }],
      routes: ["/p/[id]"],
      tip: "Anyone who opens a link can press Report this code if it is not safe.",
    },
    {
      id: "drive",
      area: "area-code",
      title: "Your Drive (files)",
      who: "signed-in",
      what: `Your own storage for programs, notebooks, data, documents and images, up to ${limits.storageMb} MB in total.`,
      steps: [
        `Open Files and drag files in, or press Upload. Up to ${MAX_FILES_PER_BATCH} files and ${BATCH_LIMIT_LABEL} at a time, and ${limits.uploadsPerHour} uploads an hour.`,
        "Use a file's menu to rename, download, delete or open it in the playground.",
        `Press New folder to make a folder (up to ${MAX_FOLDERS}, ${MAX_FOLDER_DEPTH} deep), then open it: files you upload while you are in a folder go into it.`,
        "Press Upload a folder to send a whole folder from your computer, with the folders inside it. Files of types the Drive does not take are left out.",
        "Press Move to a folder on a file to put it in another folder. An empty folder can be deleted with Delete folder.",
        "Press Share to send a file to a class or to another learner by their ID.",
        "Files others shared with you appear under Shared with you.",
      ],
      links: [{ href: "/files", label: "Files" }],
      routes: ["/files"],
    },
    {
      id: "notes",
      area: "area-code",
      title: "Notes",
      who: "signed-in",
      what: "Write your own notes for a lesson, a module, a course, or general notes. Read them all in one place and download them.",
      steps: [
        "On any page, press the Notes button in the corner of the screen and write.",
        "Open Your notes from your profile menu to see and edit all of them.",
        "Press Share this note with a class to share it, or Download my notes to keep a copy.",
      ],
      links: [{ href: "/notes", label: "Your notes" }],
      routes: ["/notes"],
    },

    // Look things up
    {
      id: "search",
      area: "area-lookup",
      title: "Search",
      who: "anyone",
      what: "Find lessons, Lab tasks, quizzes, reference entries and cheat sheets from one box. It also finds parts of PyLabs itself, such as flashcards, your Drive or certificates.",
      steps: ["Press / or Ctrl+K (Cmd+K on a Mac), or click the search box.", "Type a word, like loop or list.", "Pick a result, or press Enter to see all results grouped by type.", "Look under Parts of PyLabs for a feature, like flashcards or share."],
      links: [{ href: "/search", label: "Search" }],
      routes: ["/search"],
      keys: ["/ or Ctrl+K: jump to search"],
    },
    {
      id: "reference",
      area: "area-lookup",
      title: "Python reference",
      who: "anyone",
      what: "Short pages for Python's built-in functions and methods, each with an example.",
      steps: ["Open Reference and pick a group, or use the letter index.", "Open an entry to read it and see an example.", "Run the example in the playground."],
      links: [{ href: "/reference", label: "Reference" }],
      routes: ["/reference", "/reference/[category]", "/reference/[category]/[id]"],
    },
    {
      id: "cheatsheets",
      area: "area-lookup",
      title: "Cheat sheets",
      who: "anyone",
      what: "One page of code for each module, plus every cheat sheet on one printable page.",
      steps: [
        "Open Cheat sheets and pick a module.",
        "Press Copy on a line, or Open in Playground to run it.",
        "Press Print or save as PDF to keep a paper copy. Open the all-in-one page to print everything.",
      ],
      links: [
        { href: "/cheatsheets", label: "Cheat sheets" },
        { href: "/cheatsheets/all", label: "All on one page" },
      ],
      routes: ["/cheatsheets", "/cheatsheets/[course]/[module]", "/cheatsheets/all"],
    },

    // Progress and rewards
    {
      id: "dashboard",
      area: "area-progress",
      title: "Your dashboard",
      who: "signed-in",
      what: "Your home after signing in: XP, season rank, streak, lessons done, quiz accuracy, what to do next and what is due for review.",
      steps: [
        "Open Dashboard from your profile menu.",
        "Press Continue learning to go back to your next lesson.",
        "In your first two weeks, read Your first week: six first steps, ticked as you do them.",
        "Press Try today's challenge for the Lab task everyone shares today.",
        "Check Due for review and Weak areas to see what to practise.",
        "Look at the activity heatmap and your recent quiz attempts.",
      ],
      links: [{ href: "/dashboard", label: "Dashboard" }],
      routes: ["/dashboard"],
    },
    {
      id: "streak-goal",
      area: "area-progress",
      title: "Streak, daily goal and warm-up",
      who: "signed-in",
      what: `Your streak counts days in a row that you learn. Every ${FREEZE_EVERY_DAYS} days in a row earns a streak freeze that covers one missed day, up to ${MAX_FREEZES} at a time.`,
      steps: [
        "On the dashboard, set a daily goal from 1 to 10 activities.",
        "Do Today's warm-up: a review, a lesson or some flashcards.",
        "Come back each day to keep your streak going.",
      ],
      links: [{ href: "/dashboard", label: "Dashboard" }],
      routes: [],
    },
    {
      id: "xp",
      area: "area-progress",
      title: "XP and levels",
      who: "signed-in",
      what: "You earn XP for finished lessons, quiz answers and passed exams. Your XP page shows your level, XP by category, your history and season badges.",
      steps: ["Open XP and level from your profile menu.", "See your level and how much XP the next level needs.", "Read How XP works for the full table."],
      links: [{ href: "/xp", label: "XP and level" }],
      routes: ["/xp"],
    },
    {
      id: "leaderboard",
      area: "area-progress",
      title: "Leaderboards and seasons",
      who: "anyone",
      what: "See who earned the most XP this season, in each course and of all time. Seasons run January to April, May to August and September to December. Boards show a short name, such as Amina R. (first name and the first letter of the last), never usernames.",
      steps: [
        "Open Leaderboard and choose a board.",
        "Switch between the season, a course and all time.",
        "Look at past seasons' final standings.",
      ],
      links: [{ href: "/leaderboard", label: "Leaderboard" }],
      routes: ["/leaderboard"],
      tip: "To hide yourself, turn off Show me on the leaderboard on your account page.",
    },
    {
      id: "achievements",
      area: "area-progress",
      title: "Achievements (badges)",
      who: "signed-in",
      what: "Badges for things you do, like finishing lessons or keeping a streak. See the ones you have, the ones in progress and the ones still ahead.",
      steps: ["Open Achievements from your profile menu.", "Check In progress to see what is closest.", "Open Every badge to see how to earn each one."],
      links: [{ href: "/achievements", label: "Achievements" }],
      routes: ["/achievements"],
    },
    {
      id: "certificates",
      area: "area-progress",
      title: "Certificates",
      who: "signed-in",
      what: "Finish every lesson in a course and score 80% or more on its final exam to get a certificate with a code anyone can check.",
      steps: [
        "Open Certificates from your profile menu.",
        "Open a course's certificate when it is ready.",
        "Print it or save it as a PDF, add it to LinkedIn, copy its link, or share it from your phone.",
      ],
      links: [{ href: "/certificates", label: "Certificates" }],
      routes: ["/certificates", "/certificates/[course]"],
    },
    {
      id: "verify-certificate",
      area: "area-progress",
      title: "Check a certificate",
      who: "anyone",
      what: "Anyone, like a teacher or an employer, can check that a PyLabs certificate is real by its code.",
      steps: ["Open the certificate check page.", "Type the verification ID printed on the certificate and press Verify certificate.", "See the name, the course and the date it was issued."],
      links: [{ href: "/certificate/verify", label: "Check a certificate" }],
      routes: ["/certificate/verify", "/certificate/verify/[id]"],
    },

    // Classes
    {
      id: "join-class",
      area: "area-classes",
      title: "Join a class",
      who: "signed-in",
      what: `Join your teacher's class with its code to see what the class shares. You can be in up to ${limits.classesJoined} classes. Your own progress and files stay yours.`,
      steps: [
        "Get the class code from your teacher.",
        "Not signed in? Open Classes and press Sign in to join or make a class.",
        "Open Classes, type the code and press Join.",
        "Open the class to see Shared with the class: files you can open in the playground and notes you can read.",
        "If your teacher turned on the Class board, it shows this season's XP for the class. To stay off it, turn off Show me on the leaderboard on your account page.",
        "See Work set for the class for what your teacher set. Each item says Done or To do, and work due soon also shows on your Dashboard under From your classes.",
        "Press Leave to leave a class.",
      ],
      links: [{ href: "/classes", label: "Classes" }],
      routes: ["/classes", "/classes/[id]"],
    },
    {
      id: "teach-class",
      area: "area-classes",
      title: "Run a class as a teacher",
      who: "teacher",
      what: `Anyone with an ID can make a class and teach it. You can teach up to ${limits.classesTaught} classes, each with up to ${limits.classMembers} learners. You see each learner's lessons done, best quiz scores and Lab tasks solved.`,
      steps: [
        "Open For teachers to see the four steps of a class as a picture: create an ID, make a class, share the code, follow progress.",
        `Open Classes, type a class name (up to ${limits.classNameMax} characters) and press Create.`,
        "Give your learners the class code. Press New code if the old one leaked; the old code stops working.",
        "Press Print join card to print the class code and the steps to join, for the board or the wall.",
        "Open the class to see Learners, with lessons completed, best quiz scores and Lab tasks solved.",
        "Under How the class is doing, see the lesson quizzes with the lowest average and how many learners finished each lesson.",
        "Press Download progress (CSV) to keep a copy of everyone's progress. It has names, never usernames.",
        "Under Class board, press Turn on to show this season's XP for the class with short names, only on the class page. Press Turn off to hide it again. It is off until you turn it on.",
        "Press Remove to take a learner out, or Delete this class when the class is over.",
      ],
      links: [
        { href: "/classes", label: "Classes" },
        { href: "/teachers", label: "Classes for teachers" },
      ],
      routes: ["/teachers"],
      tip: "You see a learner's code, notes or files only when they share them with the class.",
    },
    {
      id: "class-assignments",
      area: "area-classes",
      title: "Set work for a class",
      who: "teacher",
      what: `Point your class at a lesson, a lesson quiz, a module exam, a final exam or a lesson Lab, with an optional due date and note. A class holds up to ${limits.classAssignments} items. Learners see Done or To do from their own progress.`,
      steps: [
        "Open the class you teach.",
        "Under Work set for the class, choose the type of work, then which one.",
        `Pick a due date and add a note of up to ${limits.assignmentNoteMax} characters if you want, then press Set work.`,
        "Each item shows how many learners have done it. An exam counts as done at the pass mark.",
        "Press Remove to take an item off the list.",
      ],
      links: [{ href: "/classes", label: "Classes" }],
      routes: [],
      tip: "Learners see work due in the next two weeks, and anything overdue, on their Dashboard.",
    },
    {
      id: "share-with-class",
      area: "area-classes",
      title: "Share with a class",
      who: "signed-in",
      what: `Share a file, a playground program or a note with a class you are in. A class holds up to ${limits.classFileShares} shared files and ${limits.classNoteShares} shared notes.`,
      steps: [
        "From Files, press Share on a file and choose the class.",
        "From the playground, press the share button and choose the class.",
        "From Notes, press Share this note with a class. The class always sees your latest version.",
        "You or the teacher can remove a shared item.",
        `Teachers: press Comment under a file a learner shared, write up to ${limits.shareCommentMax} characters and press Save comment. Only that learner sees it, under Your teacher wrote. Save it empty to delete it.`,
      ],
      links: [
        { href: "/files", label: "Files" },
        { href: "/notes", label: "Notes" },
      ],
      routes: [],
    },

    // Your account and safety
    {
      id: "account",
      area: "area-account",
      title: "Account settings",
      who: "signed-in",
      what: "Change your display name, first and last name and institute, see your learning at a glance, and change your password. Your username cannot be changed.",
      steps: [
        "Open Account from your profile menu.",
        "Edit Profile and press Save.",
        "To change your password, type the old one and the new one. Other devices are signed out.",
        "Turn Show me on the leaderboard on or off.",
      ],
      links: [{ href: "/account", label: "Account" }],
      routes: ["/account"],
    },
    {
      id: "ways-back-in",
      area: "area-account",
      title: "Ways back in",
      who: "signed-in",
      what: "Set up a way to get back into your ID if you forget your password.",
      steps: [
        "Open Account and find Ways back in.",
        "Save two private security questions and answers. Capital letters do not matter.",
        "Or link your Google account.",
      ],
      links: [{ href: "/account", label: "Account" }],
      routes: [],
      tip: PHONE_RECOVERY_ENABLED ? "You can also verify a phone for a text code." : "Text message recovery is paused for now.",
    },
    {
      id: "sessions",
      area: "area-account",
      title: "Signed-in devices and signing out",
      who: "signed-in",
      what: "See where you are signed in and sign out other devices or every device.",
      steps: ["Open Account and find Active sessions.", "Press Log out other sessions, or Log out of all sessions.", "Press Sign out to leave this device."],
      links: [{ href: "/account", label: "Account" }],
      routes: [],
    },
    {
      id: "delete-account",
      area: "area-account",
      title: "Delete your account",
      who: "signed-in",
      what: "Delete your ID and its data for good. This cannot be undone.",
      steps: ["Open Account and scroll to the end.", "Press Permanently delete my account.", "Confirm as the page asks."],
      links: [{ href: "/account", label: "Account" }],
      routes: [],
    },
    {
      id: "messages",
      area: "area-account",
      title: "Messages from PyLabs",
      who: "signed-in",
      what: "The admin can send you a message, for example a reply to your feedback. It shows once when you next open PyLabs.",
      steps: ["Read the message when it opens.", "Close it when you are done. It will not show again."],
      links: [{ href: "/dashboard", label: "Dashboard" }],
      routes: [],
    },
    {
      id: "privacy-terms",
      area: "area-account",
      title: "About, contact, privacy and terms",
      who: "anyone",
      what: "Who made PyLabs, how to email him, what data it keeps and why, and the rules for using it.",
      steps: ["Open About to read who made PyLabs.", "Open Contact for the email address.", "Open Privacy to see what is stored and how to ask about it.", "Open Terms for the rules of use."],
      links: [
        { href: "/about", label: "About" },
        { href: "/contact", label: "Contact" },
        { href: "/privacy", label: "Privacy" },
        { href: "/terms", label: "Terms" },
      ],
      routes: ["/about", "/contact", "/privacy", "/terms"],
    },

    // Comfort and help
    {
      id: "text-size",
      area: "area-comfort",
      title: "Text size",
      who: "anyone",
      what: "Make the text bigger or smaller on every page, or on just one page.",
      steps: ["Press the Text size button in the corner of the screen.", "Choose All pages or This page only.", "Press the minus or plus button, or press Reset."],
      links: [{ href: "/guide", label: "This guide" }],
      routes: [],
    },
    {
      id: "theme-motion",
      area: "area-comfort",
      title: "Dark mode and pausing motion",
      who: "anyone",
      what: "Switch between dark and light colours, and turn off moving effects. PyLabs remembers both.",
      steps: ["Press the dark or light mode button in the header.", "Press Pause motion in the footer to stop animations."],
      links: [{ href: "/guide", label: "This guide" }],
      routes: [],
    },
    {
      id: "keyboard",
      area: "area-comfort",
      title: "Keyboard shortcuts",
      who: "anyone",
      what: "Keys that save time across PyLabs.",
      steps: ["Use the keys below. They work when you are not typing in a box, except Ctrl+Enter and Ctrl+S in the editor."],
      links: [{ href: "/playground", label: "Playground" }],
      routes: [],
      keys: [
        "/: the search box in the header",
        "Ctrl+K (Cmd+K on a Mac): quick search across lessons and the parts of PyLabs; arrows choose, Enter opens",
        "Ctrl+Enter: run code",
        "Ctrl+S: save in the playground",
        "F: playground fullscreen, Esc to leave",
        "Space, arrows, 1 and 2: flashcards",
      ],
    },
    {
      id: "feedback",
      area: "area-comfort",
      title: "Send feedback",
      who: "anyone",
      what: "Tell the PyLabs team about a bug or an idea, with a screenshot if you like. The admin may reply with a message.",
      steps: ["Press the Send feedback button in the corner of the screen.", "Write what happened or what you want.", "Add a screenshot if it helps, and press Send."],
      links: [{ href: "/guide", label: "This guide" }],
      routes: [],
    },
    {
      id: "report",
      area: "area-comfort",
      title: "Report unsafe code or files",
      who: "anyone",
      what: "If a shared program link or a shared file looks unsafe, report it. The admin checks it, and an unsafe file is locked away.",
      steps: ["On a shared program page, press Report this code.", "On a shared file, press Report this file.", "Say what is wrong and send."],
      links: [{ href: "/files", label: "Files" }],
      routes: [],
    },

    // Admin
    {
      id: "admin-console",
      area: "area-admin",
      title: "Admin console",
      who: "admin",
      what: "An overview of PyLabs: numbers, charts and links to every admin tool.",
      steps: ["Open the admin console from the profile menu.", "Use the side menu to open a tool."],
      links: [{ href: "/admin", label: "Admin console" }],
      routes: ["/admin"],
    },
    {
      id: "admin-learners",
      area: "area-admin",
      title: "Learners",
      who: "admin",
      what: "Search learners, see one learner's progress and files, change a role or a name, and ban or unban an account.",
      steps: ["Open Learners and search.", "Open a learner to see their detail page.", "Use the actions there, and confirm."],
      links: [{ href: "/admin/learners", label: "Learners" }],
      routes: ["/admin/learners", "/admin/users/[id]"],
    },
    {
      id: "admin-activity",
      area: "area-admin",
      title: "Recent activity",
      who: "admin",
      what: "A list of recent learner and admin events, newest first.",
      steps: ["Open Recent activity.", "Read the events to see what happened and when."],
      links: [{ href: "/admin/activity", label: "Recent activity" }],
      routes: ["/admin/activity"],
    },
    {
      id: "admin-feedback",
      area: "area-admin",
      title: "Learner feedback",
      who: "admin",
      what: "Read feedback, bug reports and ideas, with screenshots, and reply to the learner.",
      steps: ["Open Learner feedback.", "Read an item and its screenshot.", "Write a reply. The learner sees it once as a message."],
      links: [{ href: "/admin/feedback", label: "Learner feedback" }],
      routes: ["/admin/feedback"],
    },
    {
      id: "admin-files",
      area: "area-admin",
      title: "Stored files and safety reports",
      who: "admin",
      what: "See stored files and storage use, handle reports about unsafe files and links, and decide which programs appear in the Made by learners gallery.",
      steps: ["Open Stored files to see files and space used.", "Open File safety reports to review reports. If a report is a false alarm, press Mark reviewed; the file stays as it is.", "For a locked file, press Lift quarantine to allow downloads again, or Delete completely.", "Under Gallery requests, press Open code to read a learner's program, then Approve or Reject. Press Remove to take a shown program out of the gallery."],
      links: [
        { href: "/admin/files", label: "Stored files" },
        { href: "/admin/reports", label: "File safety reports" },
      ],
      routes: ["/admin/files", "/admin/reports"],
    },
    {
      id: "admin-notifications",
      area: "area-admin",
      title: "Send a message",
      who: "admin",
      what: "Send learners a one-time message that shows when they next open PyLabs.",
      steps: ["Open Notifications.", "One learner is chosen first: type their username, or press All learners to write to everyone.", "Write the message and press Send message.", "Writing to everyone? Press Send to everyone in the box that asks you to confirm."],
      links: [{ href: "/admin/notifications", label: "Notifications" }],
      routes: ["/admin/notifications"],
    },
    {
      id: "admin-recovery",
      area: "area-admin",
      title: "Recovery requests",
      who: "admin",
      what: "Approve or turn down requests from learners who cannot get back into their ID.",
      steps: ["Open Recovery requests.", "Check who is asking.", "Approve to let them set a new password on the forgot password page, or turn it down."],
      links: [{ href: "/admin/recovery", label: "Recovery requests" }],
      routes: ["/admin/recovery"],
    },
  ];
}

/** Every word a search can match for an entry. */
export function entryText(entry: GuideEntry): string {
  return [entry.title, entry.what, AUDIENCE_LABEL[entry.who], ...entry.steps, ...(entry.keys ?? []), entry.tip ?? ""]
    .join(" ")
    .toLowerCase();
}
