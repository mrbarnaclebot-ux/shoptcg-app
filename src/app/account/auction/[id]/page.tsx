import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { lots } from "@/lib/auctions";
import { getCurrentUser } from "@/lib/session";
import { Room } from "./room";
type Props = PageProps<"/account/auction/[id]">;
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return {
    title: "Card auction",
    alternates: { canonical: "/account/auction/" + encodeURIComponent(id) },
  };
}
export default function AuctionPage(props: Props) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="bid-room mx-auto w-full max-w-5xl px-4 pt-3 pb-9 md:px-5 md:pt-6"
    >
      <div className="flex flex-wrap justify-between gap-2 font-bold mb-2 md:mb-6">
        <Link className="inline-flex items-center min-h-11" href="/#auctions">
          ← Auctions
        </Link>
        <Link className="inline-flex items-center min-h-11" href="/account">
          My account
        </Link>
      </div>
      <Suspense
        fallback={
          <div role="status" className="grid gap-4 md:grid-cols-2">
            <span className="sr-only">Opening auction…</span>
            <div className="skeleton h-32 md:col-start-2" />
            <div className="skeleton h-[calc(30svh+6rem)] md:col-start-1 md:row-start-1 md:row-span-2 md:h-[calc(56svh+7rem)]" />
            <div className="skeleton h-52" />
          </div>
        }
      >
        <Detail {...props} />
      </Suspense>
    </main>
  );
}
async function Detail({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const u = await getCurrentUser();
  const [lot] = await lots(getDb(), { id, viewer: u?.id });
  if (!lot) notFound();
  return <Room key={id} initial={lot} signed={!!u} />;
}
