import AnnouncementPopup from "@/components/AnnouncementPopup";
import MobileHome from "@/components/MobileHome";
import DesktopHome from "@/components/DesktopHome";

export default function Home() {
  return (
    <>
      <MobileHome />
      <div className="hidden lg:block lg:h-screen lg:overflow-hidden">
        <DesktopHome />
      </div>
      <AnnouncementPopup />
    </>
  );
}
