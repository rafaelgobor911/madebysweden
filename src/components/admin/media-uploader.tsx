"use client";

import { useRouter } from "next/navigation";

import { UploadForm } from "./media-picker";

/** Upload box of the media page: refreshes the list after each image. */
export function MediaUploader() {
  const router = useRouter();
  return <UploadForm onUploaded={() => router.refresh()} />;
}
