import { isPaired } from "@/lib/server/is-paired";
import { PairForm } from "./PairForm";

export const metadata = { title: "Pair · Shada" };

export default async function PairPage() {
  return <PairForm alreadyPaired={await isPaired()} />;
}
