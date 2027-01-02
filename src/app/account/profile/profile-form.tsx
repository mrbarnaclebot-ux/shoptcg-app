"use client";
import { useState, useTransition, useRef } from "react";
import { AtSign, UserRound } from "lucide-react";
import { TicketButton } from "@/components/ticket-button";
import { checkDisplayName } from "@/lib/bid-money";
import type { Profile } from "@/lib/collector-profile";
import { updateProfile } from "./actions";

const field =
  "block min-w-0 w-full rounded-lg border border-border-strong bg-bg p-3";
export function ProfileForm({
  profile,
  legacy,
  next,
}: {
  profile: Profile | null;
  legacy: { total: number; suggestion: string | null } | null;
  next?: string;
}) {
  const [handle, setHandle] = useState(profile?.username ?? "");
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ error: string | null } | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const photo = useRef<HTMLInputElement>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [selected, setSelected] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setNotice(null);
        const name = checkDisplayName(String(data.get("displayName") ?? ""));
        if ("error" in name) {
          setNameError(name.error);
          nameInput.current?.focus();
          return;
        }
        setNameError(null);
        start(async () => {
          try {
            const result = await updateProfile(data);
            setNotice(result);
            if (!result.error && photo.current) {
              photo.current.value = "";
              setSelected(false);
            }
          } catch {
            setNotice({
              error:
                "Could not save your profile. Check your connection and try again.",
            });
          }
        });
      }}
      onChange={() => setNotice(null)}
      className="grid min-w-0 gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-6 [overflow-wrap:anywhere]"
    >
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <UserRound size={20} aria-hidden className="text-brand-text" />
          Collector profile
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone can see your username on new bids. Your display name and
          photo are for your account.
        </p>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <label htmlFor="profile-name" className="font-semibold">
          Display name
        </label>
        <input
          className={field}
          id="profile-name"
          ref={nameInput}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "name-error" : "name-hint"}
          onChange={() => setNameError(null)}
          name="displayName"
          required
          maxLength={32}
          minLength={2}
          autoComplete="nickname"
          defaultValue={profile?.displayName}
          placeholder="Mira Chen"
        />
        {nameError ? (
          <p id="name-error" role="alert" className="text-sm text-danger">
            {nameError}
          </p>
        ) : (
          <p id="name-hint" className="text-sm text-muted-foreground">
            Start with a letter. Use 2–32 characters and up to five digits.
            Examples include M. Chen and Mira.7.
          </p>
        )}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <label htmlFor="public-handle" className="font-semibold">
          Public username
        </label>
        <div className="relative">
          <AtSign
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-text"
            size={18}
          />
          <input
            className={field + " pl-10 read-only:text-muted-foreground"}
            id="public-handle"
            name="username"
            required
            readOnly={!!profile}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="handle-hint"
            minLength={3}
            maxLength={24}
            value={handle}
            placeholder="pikahunter"
            onChange={(e) =>
              setHandle(e.target.value.toLowerCase().replace(/^@/, ""))
            }
          />
        </div>
        {legacy?.suggestion && (
          <button
            type="button"
            className="min-h-11 text-left text-sm font-semibold text-brand-text underline"
            onClick={() => {
              setHandle(legacy.suggestion!);
              setNotice(null);
            }}
          >
            Use my email prefix · @{legacy.suggestion}
          </button>
        )}
        <p id="handle-hint" className="text-sm text-muted-foreground">
          {profile
            ? "Your username is fixed so bidders can recognise you across auctions."
            : "Choose once for all auctions. Start with a letter and use 3–24 letters, numbers or underscores, with up to five digits. Your username is permanent."}
        </p>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <label htmlFor="collector-photo" className="font-semibold">
          Profile photo{" "}
          <span className="text-sm font-normal text-muted-foreground">
            (optional)
          </span>
        </label>
        <input
          ref={photo}
          className="min-h-11 w-full min-w-0 text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-strong file:px-3 file:font-semibold"
          type="file"
          name="photo"
          id="collector-photo"
          aria-describedby="photo-hint"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const size = e.target.files?.[0]?.size ?? 0;
            setTooLarge(size > 4194304);
            setSelected(size > 0);
          }}
        />
        <p id="photo-hint" className="text-sm text-muted-foreground">
          JPEG, PNG or WebP · at least 200 × 200 px · up to 4 MB
        </p>
        {tooLarge && <p role="alert">Choose a photo up to 4 MB.</p>}
        {profile?.photo && !selected && (
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="removePhoto" className="size-5" />
            Remove current photo
          </label>
        )}
      </div>
      {legacy && (
        <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
          <input
            className="mt-1 size-5 shrink-0"
            type="checkbox"
            key={handle}
            name="confirmHistory"
            required
            value={handle + ":" + legacy.total}
          />
          <span>
            Show{" "}
            <bdi className="font-bold">
              {handle ? "@" + handle : "my public username"}
            </bdi>{" "}
            on my {legacy.total} earlier {legacy.total === 1 ? "bid" : "bids"}.
            <span className="mt-1 block text-muted-foreground">
              Everyone viewing those auctions will see the same username in
              place of my previous labels. This links my bidding history across
              auctions.
            </span>
          </span>
        </label>
      )}
      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={notice.error ? "text-danger" : "text-success"}
        >
          {notice.error ?? "Profile saved"}
        </p>
      )}
      <TicketButton type="submit" disabled={pending || tooLarge}>
        {pending
          ? "Saving…"
          : next?.startsWith("/account/auction/")
            ? "Save and return to auction"
            : next?.endsWith("/cart")
              ? "Save and return to cart"
              : next?.includes("/claim/")
                ? "Save and return to event"
                : next
                  ? "Save and continue"
                  : "Save profile"}
      </TicketButton>
    </form>
  );
}
