import type { Metadata } from "next";

import { HomeB } from "../_components/home-b";

export const metadata: Metadata = { title: "Direção B: Granito" };

export default function DirectionBPage() {
  return <HomeB />;
}
