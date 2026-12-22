import content from "./public-page-content.json" with { type: "json" };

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

export const publicPages: Record<string, PublicPage> = content;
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
