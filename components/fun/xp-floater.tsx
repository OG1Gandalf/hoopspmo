"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { XP_EVENT } from "@/lib/fun";

type Float = { id: number; amount: number };

/** Floats "+10 XP" up from the bottom of the screen whenever XP is earned. */
export function XpFloater() {
  const [floats, setFloats] = useState<Float[]>([]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let nextId = 0;
    const onXp = (event: Event) => {
      const amount = (event as CustomEvent<number>).detail;
      const id = nextId++;
      setFloats((f) => [...f, { id, amount }]);
      window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1600);
    };
    window.addEventListener(XP_EVENT, onXp);
    return () => window.removeEventListener(XP_EVENT, onXp);
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center md:bottom-16">
      <AnimatePresence>
        {floats.map((f) => (
          <motion.span
            key={f.id}
            initial={{ opacity: 0, y: 12, scale: 0.8 }}
            animate={{ opacity: 1, y: reduceMotion ? 0 : -60, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 1.2, ease: "easeOut" }}
            className="rounded-full bg-primary px-4 py-1.5 text-sm font-extrabold text-primary-foreground shadow-lg"
          >
            +{f.amount} XP
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
