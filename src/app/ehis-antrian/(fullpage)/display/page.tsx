import DisplayScreen from "@/components/antrean/display/DisplayScreen";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/display", "/ehis-antrian");
  return <DisplayScreen />;
}
