"use client";

import { isWebsiteLead, type Channel } from "@/lib/constants";

export function ChannelIcon({
  channel,
  platform,
  className = "h-3.5 w-3.5",
}: {
  channel?: Channel | string;
  platform?: string;
  className?: string;
}) {
  const normPlatform = (platform || "").toLowerCase();
  if (normPlatform === "fb" || normPlatform.includes("face") || channel === "Facebook") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path
          d="M15.12 12.67l.46-3h-2.88V7.72c0-.82.4-1.62 1.69-1.62h1.31V3.54s-1.19-.2-2.33-.2c-2.37 0-3.92 1.44-3.92 4.04v2.29H6.81v3h2.62v7.26c.53.08 1.07.13 1.62.13s1.09-.05 1.62-.13v-7.26h2.45z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  if (normPlatform === "ig" || normPlatform.includes("insta") || channel === "Instagram") {
    return (
      <svg className={`${className} text-[#E1306C]`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (isWebsiteLead({ channel, platform })) {
    return (
      <img
        src="/logo-icon.png"
        alt="EduFin"
        className={`${className} object-contain shrink-0`}
      />
    );
  }
  switch (channel) {
    case "WhatsApp":
      return (
        <svg className={`${className} text-emerald-600`} viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.885 9.885m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      );
    case "Meta Ads":
      return (
        <svg className={`${className} text-[#0081FB]`} viewBox="0 0 24 24" fill="currentColor">
          <path d="M16.965 5.568c-1.996 0-3.42 1.066-4.965 2.875-1.545-1.809-2.969-2.875-4.965-2.875C3.398 5.568 0.5 8.441 0.5 12.005c0 3.564 2.898 6.437 6.535 6.437 2.115 0 3.654-1.127 5.066-3.003 1.412 1.876 2.951 3.003 5.066 3.003 3.637 0 6.535-2.873 6.535-6.437 0-3.564-2.898-6.437-6.737-6.437zm0 10.457c-2.197 0-3.785-1.697-4.965-3.593 1.18-1.896 2.768-3.593 4.965-3.593 2.268 0 4.098 1.621 4.098 3.593 0 1.972-1.83 3.593-4.098 3.593zm-9.93 0c-2.268 0-4.098-1.621-4.098-3.593 0-1.972 1.83-3.593 4.098-3.593 2.197 0 3.785 1.697 4.965 3.593-1.18 1.896-2.768 3.593-4.965 3.593z" />
        </svg>
      );
    case "Ads":
      return (
        <svg className={`${className} text-purple-600`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case "Google Sheets":
      return (
        <svg className={`${className} text-emerald-600`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18" />
          <path d="M3 15h18" />
          <path d="M9 3v18" />
        </svg>
      );
    case "Email":
      return (
        <svg className={`${className} text-sky-600`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
      );
    default:
      return (
        <svg className={`${className} text-amber-600`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
  }
}

export function LeadPlatformBadge({
  channel,
  platform,
  isColored,
  iconOnly = false,
}: {
  channel?: Channel | string;
  platform?: string;
  isColored?: boolean;
  iconOnly?: boolean;
}) {
  const normPlat = (platform || "").toLowerCase();
  const isFb = normPlat === "fb" || normPlat.includes("face") || channel === "Facebook";
  const isIg = normPlat === "ig" || normPlat.includes("insta") || channel === "Instagram";
  const isWeb = isWebsiteLead({ channel, platform });

  let label = channel || "Direct";
  let theme = "bg-zinc-100 text-zinc-700 border-zinc-200";

  if (isWeb) {
    label = "Website";
    theme = "bg-sky-100 text-sky-800 border-sky-300";
  } else if (isFb) {
    label = "Facebook";
    theme = "bg-blue-50 text-[#1877F2] border-blue-200";
  } else if (isIg) {
    label = "Instagram";
    theme = "bg-pink-50 text-pink-700 border-pink-200";
  } else if (channel === "WhatsApp") {
    label = "WhatsApp";
    theme = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (channel === "Meta Ads") {
    label = "Meta Ads";
    theme = "bg-indigo-50 text-indigo-700 border-indigo-200";
  } else if (channel === "Google Sheets") {
    label = "Sheets";
    theme = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (channel === "Email") {
    label = "Email";
    theme = "bg-sky-50 text-sky-700 border-sky-200";
  } else if (channel === "Ads") {
    label = "Ads";
    theme = "bg-purple-50 text-purple-700 border-purple-200";
  } else if (channel === "Referral/Others") {
    label = "Referral";
    theme = "bg-amber-50 text-amber-700 border-amber-200";
  }

  const tooltipTitle = `Channel: ${channel || "N/A"}${platform ? ` · Platform: ${platform}` : ""}`;

  // Website leads always render as an unmistakable pill even in compact Kanban badge rows
  if (iconOnly && !isWeb) {
    return (
      <span
        className="inline-flex items-center justify-center shrink-0 self-center"
        title={tooltipTitle}
      >
        <ChannelIcon channel={channel} platform={platform} className="h-4 w-4 shrink-0" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${
        isColored
          ? "bg-white text-zinc-900 border-white/60 shadow-2xs"
          : theme
      }`}
      title={tooltipTitle}
    >
      <ChannelIcon channel={channel} platform={platform} className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
