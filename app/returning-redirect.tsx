"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { loadState } from "@/lib/store";

/** On the front page: someone with a saved plan goes to Today (in-app navigation case). */
export function ReturningRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (loadState()) router.replace("/today");
  }, [router]);
  return null;
}
