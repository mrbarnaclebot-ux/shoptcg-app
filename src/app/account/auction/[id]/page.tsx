import { Wordmark } from "@/components/wordmark";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { lots } from "@/lib/auctions";
import { getCurrentUser } from "@/lib/session";
import { AuctionPreview } from "@/components/auction-preview";
import { Room } from "./room";
type Props = PageProps<"/account/auction/[id]">;
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const [lot] = z.uuid().safeParse(id).success
    ? await lots(getDb(), { id })
    : [];
  return {
    title: lot ? lot.title + " auction · " + lot.name : "Card auction",
    ...(lot?.image?.startsWith("https://") && {
      openGraph: {
        title: lot.title + " auction · " + lot.name,
        description: lot.description || "Auction at " + lot.name,
        images: [{ url: lot.image, alt: lot.title }],
      },
    }),
    description: lot
      ? [lot.title, lot.description, "Auction at " + lot.name]
          .filter(Boolean)
          .join(" · ")
      : undefined,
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
        <Wordmark href="/" />
        <Link
          className="inline-flex items-center min-h-11 text-sm hover:underline"
          href="/#auctions"
        >
          Auctions
        </Link>
        <Link
          className="inline-flex items-center min-h-11 text-sm hover:underline"
          href="/account"
        >
          My account
        </Link>
      </div>
      <Suspense fallback={<AuctionPreview />}>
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
