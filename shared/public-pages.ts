export type PublicPage = {
  label: string;
  title: string;
  headline: string;
  accent: string;
  description: string;
  category: string;
  sections: { title: string; body: string }[];
  action: { label: string; href: string };
  legal?: boolean;
};

export const publicPages: Record<string, PublicPage> = {
  "/about": {
    label: "About",
    title: "About Trainrung",
    headline: "BUILT FOR",
    accent: "THE CLIMB.",
    category: "OUR PURPOSE",
    description:
      "Trainrung brings the moments that make a training routine together in one personal workspace.",
    sections: [
      {
        title: "Start where you are.",
        body: "Whether you are starting out or returning to a routine, your experience and goals shape your workspace. Record the work you do and see how it changes over time.",
      },
      {
        title: "Your progress is personal.",
        body: "We believe training should be understandable, accessible and grounded in your own activity. The platform combines workouts, nutrition, recovery and goals with optional coaching.",
      },
      {
        title: "An independent project.",
        body: "Trainrung is an independently developed fitness platform built as an Aptech semester project, with an emphasis on practical workflows, accessibility and responsible technology.",
      },
    ],
    action: { label: "Explore the platform", href: "/features" },
  },
  "/features": {
    label: "Features",
    title: "Training platform features",
    headline: "YOUR TRAINING.",
    accent: "IN SYNC.",
    category: "THE PLATFORM",
    description:
      "Everything you need to organize a sustainable training routine, from your first session to your next personal best.",
    sections: [
      {
        title: "Workouts and routines",
        body: "Record sets, reps, loads and duration, create reusable plans, and schedule sessions on a training calendar.",
      },
      {
        title: "Fuel and recovery",
        body: "Log meals, macronutrients, hydration and sleep together so you can understand your habits.",
      },
      {
        title: "Progress and milestones",
        body: "Follow your workout activity, weight measurements, personal bests, goals and completed habits.",
      },
      {
        title: "Coaching and community",
        body: "Connect with a verified trainer, receive assigned programs and join capacity-managed classes and challenges.",
      },
      {
        title: "Your workspace, your data",
        body: "Review and edit your records, export your workspace and manage trainer access from your profile.",
      },
    ],
    action: { label: "Start your workspace", href: "/register" },
  },
  "/training": {
    label: "Training",
    title: "Training plans and workout tracking",
    headline: "PLAN IT.",
    accent: "DO IT.",
    category: "WORKOUTS & ROUTINES",
    description:
      "Turn your intention into a routine you can repeat, review and adapt.",
    sections: [
      {
        title: "Build a plan",
        body: "Choose exercises from the movement library and combine them into a training plan. Use the routine builder to create an editable draft based on your profile.",
      },
      {
        title: "Make time for training",
        body: "Schedule sessions on your training calendar. When you complete a planned session, convert it into a workout log and record the exercises you performed.",
      },
      {
        title: "Review each session",
        body: "Record sets, repetitions, weights and notes. Use the rest timer during your training and follow your activity chart and personal bests as your records grow.",
      },
    ],
    action: { label: "Browse the exercise library", href: "/exercises" },
  },
  "/coaching": {
    label: "Coaching",
    title: "Coaching on Trainrung",
    headline: "GUIDANCE FOR",
    accent: "YOUR GOALS.",
    category: "WORK WITH A TRAINER",
    description:
      "Build a training relationship with a verified coach and keep your conversations and programs together.",
    sections: [
      {
        title: "Connect by choice",
        body: "Add your trainer’s account email in profile settings and grant consent. A connected trainer can view your limited training summary.",
      },
      {
        title: "Plan together",
        body: "Trainers can create exercise programs for connected members. Review assigned routines, save a program to your plans and record your own sessions.",
      },
      {
        title: "Stay connected",
        body: "Send coaching messages through the workspace. You can disconnect your trainer or revoke consent at any time in settings.",
      },
    ],
    action: { label: "Open your coaching workspace", href: "/app/coaching" },
  },
  "/community": {
    label: "Community",
    title: "Community classes and challenges",
    headline: "SHOW UP.",
    accent: "TOGETHER.",
    category: "COMMUNITY & EVENTS",
    description:
      "Find shared goals, workshops and fitness challenges that fit your training rhythm.",
    sections: [
      {
        title: "Find an activity",
        body: "Browse available classes, workshops and challenges in the community workspace. Each activity has information about its focus and available capacity.",
      },
      {
        title: "Reserve your place",
        body: "Join an activity from your account. Availability is checked at enrollment so bookings stay within the event capacity.",
      },
      {
        title: "Make a change when you need to",
        body: "Leave an activity from the community page if your plans change. Your place is released for another member.",
      },
    ],
    action: { label: "Explore community events", href: "/app/events" },
  },
  "/help": {
    label: "Help center",
    title: "Help center and common questions",
    headline: "NEED A",
    accent: "HAND?",
    category: "SUPPORT",
    description:
      "Find answers about getting started, managing your account and using your Trainrung workspace.",
    sections: [
      {
        title: "How do I get started?",
        body: "Create an account and verify your email. You can also try the local demo when it is available, using synthetic training records.",
      },
      {
        title: "I did not receive a verification message.",
        body: "Check your spam or promotions folder, confirm your email spelling, then use the resend verification page to request a new link.",
      },
      {
        title: "I forgot my password.",
        body: "Open the password recovery page, request a link and follow the instructions to choose a new password.",
      },
      {
        title: "How do I share my records with a trainer?",
        body: "Go to settings, enter your verified trainer’s email, grant consent and save. You can remove the connection whenever you choose.",
      },
      {
        title: "How can I send feedback?",
        body: "Open Settings in your workspace and submit feedback using the feedback panel. Administrators can review submitted feedback. You can also export your personal records from Settings.",
      },
    ],
    action: { label: "Open account recovery", href: "/recover" },
  },
  "/privacy": {
    label: "Privacy policy",
    title: "Privacy policy",
    headline: "YOUR DATA,",
    accent: "YOUR CHOICE.",
    category: "LEGAL & PRIVACY",
    description:
      "Trainrung uses your account and fitness information to provide and protect your personal workspace.",
    legal: true,
    sections: [
      {
        title: "Information we process",
        body: "Account details, authentication records, training, nutrition, hydration, recovery, goals, habits and optional coaching messages are stored to provide the service. Demo workspaces use synthetic records.",
      },
      {
        title: "Use of information",
        body: "We use your information to authenticate your account, display your records, provide training tools, support coaching when you consent and protect the platform from abuse.",
      },
      {
        title: "Training and coaching access",
        body: "Your fitness records belong to your account. A connected trainer can view a limited training summary and assign programs when you grant consent. You may remove trainer access in Settings.",
      },
      {
        title: "Service providers and security",
        body: "When configured, Resend delivers account verification and password-recovery messages, and Google reCAPTCHA assesses suspicious account requests. These providers process the information required for those services. Secure session cookies and request checks protect your account.",
      },
      {
        title: "Your controls",
        body: "You can correct or delete individual records and export your workspace data in Settings. Use the feedback panel to submit privacy or account-related requests.",
      },
      {
        title: "Policy changes",
        body: "This policy describes the current project functionality. Updates will be reflected on this page when the platform changes.",
      },
    ],
    action: { label: "Manage your workspace", href: "/app/settings" },
  },
  "/terms": {
    label: "Terms of service",
    title: "Terms of service",
    headline: "TRAIN WITH",
    accent: "RESPECT.",
    category: "LEGAL & TERMS",
    description:
      "These terms describe the conditions for using the Trainrung training workspace.",
    legal: true,
    sections: [
      {
        title: "Using Trainrung",
        body: "Use the service for personal training organization, fitness tracking and authorized coaching. Provide accurate account information and keep your credentials secure.",
      },
      {
        title: "Your account and content",
        body: "You are responsible for the records and messages you submit. Respect other members, avoid unauthorized access and use the reporting and feedback features for concerns.",
      },
      {
        title: "Fitness information",
        body: "Trainrung provides general fitness organization and educational movement information. Choose activities appropriate to your abilities and seek qualified professional guidance when needed.",
      },
      {
        title: "Coaching and availability",
        body: "Trainer connections require your consent. Event availability is subject to capacity. Platform features may evolve as development continues.",
      },
      {
        title: "Account access",
        body: "Accounts may be restricted when necessary to protect users and prevent abuse. You can manage your records and export your workspace in Settings.",
      },
      {
        title: "Questions and feedback",
        body: "For questions about the platform, visit the Help Center or submit feedback through your workspace.",
      },
    ],
    action: { label: "Read the privacy policy", href: "/privacy" },
  },
};
export const publicRoutes = [
  "/",
  "/about",
  "/features",
  "/training",
  "/exercises",
  "/coaching",
  "/community",
  "/help",
  "/privacy",
  "/terms",
];
export const accountRoutes = [
  "/login",
  "/register",
  "/recover",
  "/resend",
  "/reset",
  "/verify",
];
export const workspaceRoutes = [
  "/app",
  "/app/overview",
  "/app/workouts",
  "/app/nutrition",
  "/app/recovery",
  "/app/progress",
  "/app/goals",
  "/app/plans",
  "/app/habits",
  "/app/coaching",
  "/app/events",
  "/app/settings",
  "/app/admin",
];
