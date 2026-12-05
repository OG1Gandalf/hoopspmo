"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

function isInAppBrowser(ua: string) {
  return /FBAN|FBAV|Instagram|Line\/|WhatsApp|Twitter|LinkedInApp|MicroMessenger|Snapchat|Pinterest|TikTok|Bytedance|Musical|Discord/i.test(
    ua,
  );
}

export function InAppBrowserBanner() {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setShow(isInAppBrowser(navigator.userAgent));
  }, []);

  if (!show) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-border bg-card px-4 py-3 text-sm shadow-xs">
      <p className="font-semibold">Open this page in Chrome or Safari to sign in</p>
      <p className="mt-0.5 text-muted-foreground">Google blocks sign-in inside apps like WhatsApp or Instagram.</p>
      <Button
        size="sm"
        className="mt-2 rounded-xl"
        onClick={async () => {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </Button>
    </div>
  );
}
