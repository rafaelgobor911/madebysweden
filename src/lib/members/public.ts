import "server-only";

/** The public profile (/u/<handle>), read as anon: only what the site shows. */
import { asAnon } from "@/lib/db/client";

import { type GarageVehicle, listGarage, type MemberPhoto } from "./garage";

export interface PublicProfile {
  id: string;
  handle: string;
  displayName: string;
  city: string | null;
  uf: string | null;
  bio: string | null;
  role: string;
  createdAt: Date;
  reputation: number;
  avatar: MemberPhoto | null;
  garage: GarageVehicle[];
}

export async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  if (!/^[a-z0-9][a-z0-9._-]{1,29}$/.test(handle)) return null;
  return asAnon(async (tx) => {
    const [p] = await tx<Omit<PublicProfile, "avatar" | "garage">[]>`
      select id, handle, display_name as "displayName", city, uf, bio, role, created_at as "createdAt",
        reputation
      from mbs.profiles where handle = ${handle}`;
    if (!p) return null;
    const [avatar] = await tx<MemberPhoto[]>`
      select ph.id, ph.variants, ph.width, ph.height, ph.alt, ph.vehicle_id as "vehicleId"
      from mbs.member_photos ph join mbs.profiles pr on pr.avatar_photo_id = ph.id
      where pr.id = ${p.id}`;
    const garage = await listGarage(tx as never, p.id);
    return { ...p, avatar: avatar ?? null, garage };
  });
}
