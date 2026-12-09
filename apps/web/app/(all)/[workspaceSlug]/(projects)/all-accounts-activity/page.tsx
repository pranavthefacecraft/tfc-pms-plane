import { redirect } from "react-router";

export function clientLoader() {
  throw redirect("/activity/");
}

export default function LegacyActivityPage() {
  return null;
}
