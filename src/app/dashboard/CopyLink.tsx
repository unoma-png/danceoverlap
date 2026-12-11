"use client";

import { useState } from "react";

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const [href, setHref] = useState(path);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        readOnly
        aria-label="Your public profile link"
        className="input flex-1 !py-2 text-sm"
        value={href}
        onFocus={(e) => {
          setHref(`${window.location.origin}${path}`);
          e.currentTarget.select();
        }}
      />
      <button
        type="button"
        className="btn-secondary"
        onClick={async () => {
          const full = `${window.location.origin}${path}`;
          setHref(full);
          try {
            await navigator.clipboard.writeText(full);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* clipboard unavailable: the field above can be copied manually */
          }
        }}
      >
        {copied ? "Copied!" : "Copy link"}
      </button>
    </div>
  );
}
