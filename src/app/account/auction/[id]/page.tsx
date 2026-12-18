import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { lots } from "@/lib/auctions";
import { getCurrentUser } from "@/lib/session";
import { Room } from "./room";
type Props = PageProps<"/account/auction/[id]">;
export default function AuctionPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-9">
      <div className="flex justify-between font-bold mb-8">
        <Link href="/">← tcgmart.app</Link>
        <Link href="/account">My account</Link>
      </div>
      <Suspense fallback={<p>Opening auction…</p>}>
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
