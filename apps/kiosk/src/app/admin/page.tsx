import { connection } from "next/server";
import { publicApiUrl } from "@/lib/server/env";
import { Admin } from "./Admin";
export default async function Page() {
  await connection();
  return <Admin demo={process.env.LOCAL_MAKER_DEMO === "true"} base={publicApiUrl() + "/admin"} />;
}
