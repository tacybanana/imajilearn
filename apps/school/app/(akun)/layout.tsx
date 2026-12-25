import { AuthFrame } from "@imajilearn/ui/auth";
import { Brand, LightMark } from "../brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthFrame brand={<Brand />} aside={<LightMark size={180} />}>
      {children}
    </AuthFrame>
  );
}
