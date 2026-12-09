"use client";
import { useEffect, useRef } from "react";

/** Ignore asynchronous reads that belong to an earlier selection or unmounted view. */
export function useRequestVersion() {
  const version = useRef(0);
  useEffect(() => {
    const current = version;
    return () => { current.current++; };
  }, []);
  return version;
}
