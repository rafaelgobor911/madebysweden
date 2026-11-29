/**
 * Turns a translated release into a draft news post (never published here,
 * rule 4 of CLAUDE.md). Images are fetched from the press office, processed
 * like any upload (sizes, no metadata) and get the source's credit and a link
 * to the original release (rule 3).
 */
import type postgres from "postgres";

import { postFormSchema } from "@/lib/admin/post-form";
import { createPost, savePost } from "@/lib/admin/posts";
import { b, type BodyDoc, type BodyNode, slugify } from "@/lib/content/body";
import { createMedia } from "@/lib/media/library";
import { processImage } from "@/lib/media/process";
import type { MediaStorage } from "@/lib/media/storage";
import { mediaUrl } from "@/lib/media/url";

import type { ReleaseBlock, ReleaseImage } from "./parse";
import type { Translation } from "./translate";

type Sql = postgres.Sql;

/** Press photos come at full resolution: more room than an editor's upload. */
export const RELEASE_IMAGE_MAX_BYTES = 40 * 1024 * 1024;

export interface ReleaseForDraft {
  id: string;
  title: string;
  originalUrl: string | null;
  images: ReleaseImage[];
  sourceName: string;
  credit: string;
}

export interface DraftDeps {
  fetchImage: (url: string) => Promise<Buffer>;
  /** null: images are skipped (and the reason goes to the notes). */
  storage: MediaStorage | null;
}

export interface Author {
  profileId: string;
  actor: string;
}

/**
 * The byline of a release's draft is its source ("Volvo Cars Global"): a
 * profile without login, created on first use (D-71). "Redação" when the
 * source has no usable name.
 */
export async function releasesAuthor(sql: Sql, sourceName: string): Promise<Author> {
  const name = sourceName.trim().slice(0, 80);
  const handle = slugify(name).slice(0, 30).replace(/-+$/, "");
  const [h, n] = handle.length >= 2 ? [handle, name] : ["redacao", "Redação"];
  await sql`insert into mbs.profiles (handle, display_name, role) values (${h}, ${n}, 'user')
            on conflict (handle) do nothing`;
  const [row] = await sql<{ id: string }[]>`select id from mbs.profiles where handle = ${h}`;
  return { profileId: row!.id, actor: "job:translate-releases" };
}

export function bodyFromBlocks(
  blocks: ReleaseBlock[],
  extraImages: { mediaId: string; preview: string | null; alt: string }[],
): BodyDoc {
  const content: BodyNode[] = blocks
    .map((block) => ({ ...block, text: block.text.trim() }))
    .filter((block) => block.text)
    .map((block) => (block.kind === "heading" ? b.h2(block.text) : b.p(block.text)));
  if (extraImages.length === 1) {
    const [img] = extraImages;
    content.push({
      type: "image",
      attrs: { mediaId: img!.mediaId, src: img!.preview, alt: img!.alt },
    });
  } else if (extraImages.length > 1) {
    content.push({
      type: "gallery",
      attrs: {
        mediaIds: extraImages.map((i) => i.mediaId),
        previews: extraImages.map((i) => i.preview),
      },
    });
  }
  return b.doc(...content);
}

const clip = (text: string, max: number) => {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trimEnd()}…`;
};

export async function createReleaseDraft(
  sql: Sql,
  release: ReleaseForDraft,
  translation: Translation,
  deps: DraftDeps,
  author: Author,
): Promise<{ postId: string; imageProblems: string[] }> {
  const [categories, tags, models] = await Promise.all([
    sql<{ id: string; slug: string }[]>`select id, slug from mbs.categories`,
    sql<{ id: string; slug: string }[]>`select id, slug from mbs.tags`,
    sql<{ id: string }[]>`select id from mbs.vehicle_models`,
  ]);
  const categoryId = categories.find((c) => c.slug === translation.category)?.id ?? "";
  const tagIds = translation.tags
    .map((slug) => tags.find((t) => t.slug === slug)?.id)
    .filter((id): id is string => !!id)
    .slice(0, 30);
  const modelIds = translation.models.filter((id) => models.some((m) => m.id === id)).slice(0, 30);

  // Images: the first is the featured one, the rest go at the end of the text.
  const imageProblems: string[] = [];
  const imported: { mediaId: string; preview: string | null; alt: string }[] = [];
  if (release.images.length && !deps.storage) {
    imageProblems.push(
      "O armazenamento de imagens não está configurado; as fotos não foram importadas.",
    );
  }
  for (const [i, image] of release.images.entries()) {
    if (!deps.storage) break;
    const caption = clip(translation.image_captions[i] || image.caption || "", 300) || null;
    try {
      const processed = await processImage(await deps.fetchImage(image.url), {
        maxBytes: RELEASE_IMAGE_MAX_BYTES,
      });
      const media = await createMedia(sql, deps.storage.put, processed, {
        alt: caption ?? clip(translation.title, 300),
        caption,
        credit: release.credit,
        sourceUrl: release.originalUrl,
        uploadedBy: author.profileId,
        actor: author.actor,
      });
      const preview =
        media.variants.find((v) => v.format === "webp" && v.w <= 960) ?? media.variants[0];
      imported.push({
        mediaId: media.id,
        preview: preview ? mediaUrl(preview.path) : null,
        alt: media.alt,
      });
    } catch (e) {
      imageProblems.push(
        `Imagem ${i + 1} (${image.url}) não foi importada: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  const body = bodyFromBlocks(translation.blocks, imported.slice(1));
  const input = postFormSchema.parse({
    action: "save",
    type: "news",
    title: clip(translation.title || release.title, 200),
    slug: "",
    dek: clip(translation.dek, 300),
    body: JSON.stringify(body),
    categoryId,
    tagIds,
    modelIds,
    featuredMediaId: imported[0]?.mediaId ?? "",
    socialMediaId: "",
    seoTitle: clip(translation.seo_title, 70),
    seoDescription: clip(translation.seo_description, 170),
    credit: release.images.length ? release.credit : "",
    sourceName: release.sourceName,
    sourceUrl: release.originalUrl ?? "",
    isPressRelease: true,
    featured: false,
    appliesModels: "",
    appliesYears: "",
    appliesEngines: "",
    reviewedAt: "",
    scheduledFor: "",
  });
  const postId = await createPost(sql, {
    type: "news",
    authorId: author.profileId,
    actor: author.actor,
  });
  await savePost(sql, postId, input, author);
  return { postId, imageProblems };
}
