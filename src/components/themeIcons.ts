import { BookOpen, Trees, Waves, type LucideIcon } from "lucide-react";
import type { UIVersion } from "@/lib/uiVersions";

export const themeIcons = { classic: Trees, new: BookOpen, dawn: Waves } satisfies Record<UIVersion, LucideIcon>;
