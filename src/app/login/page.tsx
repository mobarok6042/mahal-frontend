import { Suspense } from "react";
import SignInView from "@/components/sign-in-view";

export const metadata = {
  title: "Sign in | Mahal",
};

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <SignInView />
    </Suspense>
  );
}
