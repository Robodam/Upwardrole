import { jsonSuccess } from "@/lib/errors";
import { REGION_LIST } from "@/lib/regional/regions";

export async function GET() {
  return jsonSuccess({ regions: REGION_LIST });
}
