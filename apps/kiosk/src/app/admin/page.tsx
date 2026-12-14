import { connection } from "next/server";
import { publicApiUrl, serverEnv } from "@/lib/server/env";
import { Admin } from "./Admin";
export default async function Page() {
  await connection();
  return (
    <Admin
      google={serverEnv().GOOGLE_CLIENT_ID}
      demo={process.env.LOCAL_MAKER_DEMO === "true"}
      base={publicApiUrl() + "/admin"}
    />
  );
}
