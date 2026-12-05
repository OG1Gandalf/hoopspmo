"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { revertToGoogleAvatar, setAvatarUrl } from "@/app/actions/profile";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { squareAvatarFile } from "@/lib/profile/avatar";
import { getBrowserSupabase } from "@/lib/supabase/browser";

type Props = {
  profileId: string;
  authUserId: string;
  fullName: string;
  avatarUrl: string | null;
  googleAvatarUrl: string | null;
  onChanged: (url: string | null) => void;
};

export function AvatarEditor({ profileId, authUserId, fullName, avatarUrl, googleAvatarUrl, onChanged }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const processed = await squareAvatarFile(file);
      const path = `${authUserId}/avatar.webp`;
      const supabase = getBrowserSupabase();
      const { error: upError } = await supabase.storage.from("avatars").upload(path, processed, {
        contentType: "image/webp",
        upsert: true,
      });
      if (upError) throw new Error(upError.message);
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = `${data.publicUrl}?v=${Date.now()}`;
      const res = await setAvatarUrl(url);
      if (!res.ok) throw new Error(res.error);
      onChanged(url);
      toast.success("Photo updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const revert = async () => {
    setBusy(true);
    const res = await revertToGoogleAvatar();
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    onChanged(res.avatarUrl);
    toast.success("Using your Google photo");
  };

  return (
    <div className="flex flex-col items-center gap-3 sm:items-start">
      <button
        type="button"
        className="group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        aria-label="Change profile photo"
      >
        <PersonAvatar
          person={{ id: profileId, full_name: fullName, avatar_url: avatarUrl }}
          className="size-24"
          size="lg"
        />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="size-6 text-white" />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" className="rounded-xl" disabled={busy} onClick={() => inputRef.current?.click()}>
          Upload photo
        </Button>
        {googleAvatarUrl ? (
          <Button type="button" size="sm" variant="ghost" className="rounded-xl" disabled={busy} onClick={() => void revert()}>
            Use my Google photo
          </Button>
        ) : null}
      </div>
    </div>
  );
}
