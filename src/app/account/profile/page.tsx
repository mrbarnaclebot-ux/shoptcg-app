import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getDb } from "@/db";
import { destination } from "@/lib/access";
import { getProfile, legacyOption } from "@/lib/collector-profile";
import { ProfileForm } from "./profile-form";

export const metadata = {
  title: "Collector profile",
  robots: { index: false },
};
type Props = PageProps<"/account/profile">;
export default function Setup(props: Props) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-xl px-4 py-8 sm:py-16"
    >
      <Suspense fallback={<p role="status">Opening profile…</p>}>
        <ProfileSetup {...props} />
      </Suspense>
    </main>
  );
}
async function ProfileSetup({ searchParams }: Props) {
  const next = destination((await searchParams).next ?? "/account");
  const account = await getCurrentUser();
  if (!account) redirect("/join?next=" + encodeURIComponent(next));
  const db = getDb();
  if (await getProfile(db, account.id)) redirect(next);
  const back = next.endsWith("/cart")
    ? "cart"
    : next.includes("/claim/")
      ? "event"
      : next.startsWith("/account/auction/")
        ? "auction"
        : null;
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-4xl leading-tight font-black">
        Complete your profile
      </h1>
      <ProfileForm
        profile={null}
        next={next}
        legacy={await legacyOption(db, account)}
      />
      {back && (
        <Link
          href={next}
          className="inline-flex min-h-11 items-center justify-center underline"
        >
          Back to {back}
          {back === "auction" ? " without bidding" : ""}
        </Link>
      )}
    </div>
  );
}
