import { storeOrNull } from "@/lib/session";
import { DashboardNav } from "./nav";

export async function StoreNavigation() {
  return (await storeOrNull()) ? <DashboardNav /> : null;
}
