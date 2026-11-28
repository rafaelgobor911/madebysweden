import type { Metadata } from "next";

import { HomeA } from "../_components/home-a";

export const metadata: Metadata = { title: "Direção A: Fiorde" };

export default function DirectionAPage() {
  return <HomeA />;
}
