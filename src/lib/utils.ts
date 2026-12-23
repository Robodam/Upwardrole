import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { REGION_CONFIGS } from "@/lib/regional/regions";
import type { RegionCode } from "@/types/domain";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getDocTerm(region: RegionCode = "GB"): "CV" | "Resume" {
  return REGION_CONFIGS[region].docTerm;
}

export function createRequestId(): string {
  return crypto.randomUUID();
}
