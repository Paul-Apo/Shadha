import { redirect } from "next/navigation";
import { Kiosk } from "@/components/kiosk/Kiosk";
import { isPaired } from "@/lib/server/is-paired";

export default async function Home() {
  if (!(await isPaired())) redirect("/pair");
  return <Kiosk />;
}
