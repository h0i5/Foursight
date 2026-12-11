import { decodeJwt } from "@/app/lib/api/session";

/** Kept for existing imports; decodeJwt handles base64url properly. */
export default function parseJwt(token: string) {
  return decodeJwt(token) ?? undefined;
}
