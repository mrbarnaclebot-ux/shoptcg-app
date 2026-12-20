"use client";
import { ViewTransition, type ReactNode } from "react";

export function AuctionArt({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={"lot-" + id} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}
