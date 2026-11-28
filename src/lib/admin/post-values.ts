import type postgres from "postgres";

import type { PostFormValues } from "@/components/admin/post-form";
import { formatDateTime } from "@/lib/content/format";
import type { Media } from "@/lib/content/queries";
import { mediaUrl } from "@/lib/media/url";

import type { AdminPost } from "./posts";
import { toLocalInput } from "./schedule";

const preview = (m: Media | null) => {
  if (!m) return null;
  const v = m.variants.find((x) => x.format === "webp" && x.w <= 960) ?? m.variants[0];
  return { media: m, preview: v ? mediaUrl(v.path) : null };
};

/** What the editor form needs from a post (with previews of its images). */
export async function postFormValues(sql: postgres.Sql, post: AdminPost): Promise<PostFormValues> {
  const mediaIds = [post.featuredMediaId, post.socialMediaId].filter(Boolean) as string[];
  const media = mediaIds.length
    ? await sql<Media[]>`
        select id, width, height, variants, alt, caption, credit, source_url as "sourceUrl"
        from mbs.media where id in ${sql(mediaIds)}`
    : [];
  const byId = (mid: string | null) => media.find((m) => m.id === mid) ?? null;
  return {
    id: post.id,
    type: post.type,
    status: post.status,
    title: post.title,
    slug: post.slug,
    dek: post.dek ?? "",
    body: post.body,
    categoryId: post.categoryId ?? "",
    tagIds: post.tagIds,
    modelIds: post.modelIds,
    featured: preview(byId(post.featuredMediaId)),
    social: preview(byId(post.socialMediaId)),
    seoTitle: post.seoTitle ?? "",
    seoDescription: post.seoDescription ?? "",
    credit: post.credit ?? "",
    sourceName: post.sourceName ?? "",
    sourceUrl: post.sourceUrl ?? "",
    isPressRelease: post.isPressRelease,
    isFeatured: post.featured,
    appliesModels: post.appliesTo?.models ?? "",
    appliesYears: post.appliesTo?.years ?? "",
    appliesEngines: post.appliesTo?.engines ?? "",
    reviewedAt: post.reviewedAt ?? "",
    scheduledFor: post.scheduledFor ? toLocalInput(post.scheduledFor) : "",
    scheduledLabel: post.scheduledFor ? formatDateTime(post.scheduledFor) : null,
  };
}
