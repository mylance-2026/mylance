import type { Db, User } from "./store";

/** Example people for the preview site only. This branch must never go live. */
export const CLIENT = "emma", FREELANCER = "leo", OWNER_ID = "owner";
const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const person = (id: string, name: string, role: "client" | "freelancer" | "admin", news: boolean, days: number): User => ({
  id, email: `${id}@example.com`, pw: "", name, username: id, isClient: role !== "freelancer", isFreelancer: role === "freelancer", isAdmin: role === "admin", suspended: false,
  country: "", headline: "", bio: "", skills: [], languages: [], level: "intermediate", timezone: "", available: true, createdAt: ago(days), portfolio: [], news,
});
export const previewSeed = (): Pick<Db, "users"> => ({
  users: [person(OWNER_ID, "Owner Example", "admin", false, 30), person(CLIENT, "Emma Example", "client", true, 1), person(FREELANCER, "Leo Example", "freelancer", false, 1), person("nina", "Nina Example", "freelancer", true, 2), person("noah", "Noah Example", "client", true, 3)],
});
