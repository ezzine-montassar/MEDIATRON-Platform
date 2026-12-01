import type { MetadataRoute } from "next";
import { publications } from "@/lib/data/publications";
import { projectsApi, newsApi, membersApi } from "@/lib/api";
import { toDisplayProject, toDisplayNews, toDisplayMember } from "@/lib/adapters";

const BASE_URL = "https://mediatron.tn";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const members = (await membersApi.list()).map(toDisplayMember);
  const projects = (await projectsApi.list()).map(toDisplayProject);
  const news = (await newsApi.list()).map(toDisplayNews);

  const staticRoutes = [
    "",
    "/about",
    "/research",
    "/members",
    "/projects",
    "/publications",
    "/events",
    "/opportunities",
    "/contact",
  ].map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
  }));

  const memberRoutes = members.map((member) => ({
    url: `${BASE_URL}/members/${member.slug}`,
    lastModified: new Date(),
  }));
  const publicationRoutes = publications.map((pub) => ({
    url: `${BASE_URL}/publications/${pub.slug}`,
    lastModified: new Date(),
  }));
  const projectRoutes = projects.map((project) => ({
    url: `${BASE_URL}/projects/${project.slug}`,
    lastModified: new Date(),
  }));
  const newsRoutes = news.map((item) => ({
    url: `${BASE_URL}/events/${item.slug}`,
    lastModified: new Date(item.date),
  }));

  return [...staticRoutes, ...memberRoutes, ...publicationRoutes, ...projectRoutes, ...newsRoutes];
}
