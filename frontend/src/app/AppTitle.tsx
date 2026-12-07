// The name of the page and of the home screen icon is the event's name (PWA-03): the browser
// tab shows it, and iOS takes it from the page when a guest adds the site to the home screen.
import { useEffect } from "react";
import { APP_NAME_MAX } from "@zappaloo/shared";
import { useTranslation } from "react-i18next";
import { useEvent } from "./event.ts";
import { useSite, useSiteName } from "../guest/site.ts";

export function AppTitle() {
  const { t } = useTranslation();
  const name = useSiteName() ?? t("app.name");
  const event = useEvent();
  const site = useSite();
  // The home screen name: the admin's app name, else the event's name cut to 12 letters (PWA-08).
  const homeName =
    event?.appName ??
    site?.appName ??
    Array.from(new Intl.Segmenter().segment(name), (part) => part.segment)
      .slice(0, APP_NAME_MAX)
      .join("")
      .trim();
  useEffect(() => {
    document.title = name;
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute("content", homeName);
  }, [name, homeName]);
  return null;
}
