"use client";

import { useEffect, useState } from "react";

const MESSAGES = [
  "Polishing the reels…",
  "Bribing the algorithm…",
  "Untangling the tripod cables…",
  "Waiting for the perfect golden hour…",
  "Rendering at 99%…",
];

export function LoadingMessage() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % MESSAGES.length), 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <p role="status" className="text-sm font-medium text-muted-foreground">
      {MESSAGES[index]}
    </p>
  );
}
