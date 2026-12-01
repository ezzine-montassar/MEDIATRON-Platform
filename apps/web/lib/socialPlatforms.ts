import { Globe, Link2, type LucideIcon } from "lucide-react";
import {
  FaFacebook,
  FaGithub,
  FaInstagram,
  FaResearchgate,
  FaTelegram,
  FaTiktok,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import type { IconType } from "react-icons";

/** Curated set of networking platforms a member can attach to their profile.
 * Each entry uses the platform's actual brand mark (react-icons' Font
 * Awesome 6 brand set) so it's instantly recognizable — "Personal website"
 * is the only generic icon, since it isn't a single brand. Any platform not
 * in this list can still be added under a custom label, keyed by that label
 * rather than one of the ids below. */
export interface SocialPlatform {
  id: string;
  label: string;
  icon: LucideIcon | IconType;
  placeholder: string;
}

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { id: "facebook", label: "Facebook", icon: FaFacebook, placeholder: "https://facebook.com/username" },
  { id: "instagram", label: "Instagram", icon: FaInstagram, placeholder: "https://instagram.com/username" },
  { id: "x", label: "X (Twitter)", icon: FaXTwitter, placeholder: "https://x.com/username" },
  { id: "youtube", label: "YouTube", icon: FaYoutube, placeholder: "https://youtube.com/@channel" },
  { id: "github", label: "GitHub", icon: FaGithub, placeholder: "https://github.com/username" },
  { id: "researchgate", label: "ResearchGate", icon: FaResearchgate, placeholder: "https://researchgate.net/profile/..." },
  { id: "website", label: "Personal website", icon: Globe, placeholder: "https://..." },
  { id: "whatsapp", label: "WhatsApp", icon: FaWhatsapp, placeholder: "https://wa.me/..." },
  { id: "telegram", label: "Telegram", icon: FaTelegram, placeholder: "https://t.me/username" },
  { id: "tiktok", label: "TikTok", icon: FaTiktok, placeholder: "https://tiktok.com/@username" },
];

export const CUSTOM_SOCIAL_ICON = Link2;

export function socialPlatformMeta(key: string): { label: string; icon: LucideIcon | IconType } {
  const known = SOCIAL_PLATFORMS.find((p) => p.id === key);
  return known ? { label: known.label, icon: known.icon } : { label: key, icon: CUSTOM_SOCIAL_ICON };
}
