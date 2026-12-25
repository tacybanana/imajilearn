import { AuthFrame } from "@imajilearn/ui/auth";
import { Mascot, Wordmark } from "../brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthFrame brand={<Wordmark />} aside={<Mascot className="auth-mascot" />}>
      {children}
    </AuthFrame>
  );
}
