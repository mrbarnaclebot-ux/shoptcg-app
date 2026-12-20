"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const localZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function LocalTime({
  value,
  dateOnly = false,
}: {
  value: Date | string;
  dateOnly?: boolean;
}) {
  const zone = useSyncExternalStore(subscribe, localZone, () => "UTC");
  const date = new Date(value);
  return (
    <time
      className="tabular-nums"
      dateTime={date.toISOString()}
      title={date.toUTCString()}
    >
      {new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        month: "short",
        day: "numeric",
        year: "numeric",
        ...(!dateOnly && {
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short" as const,
        }),
      }).format(date)}
    </time>
  );
}
