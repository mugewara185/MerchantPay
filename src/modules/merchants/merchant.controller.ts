import { handleApiError } from "@/lib/api/errors";
import { ok, parseJsonBody } from "@/lib/api/response";
import { upsertMerchantSchema } from "@/modules/merchants/merchant.schema";
import {
  getMerchantProfile,
  saveMerchantProfile,
} from "@/modules/merchants/merchant.service";

export async function getMerchant(): Promise<Response> {
  try {
    const profile = await getMerchantProfile();
    return ok(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function putMerchant(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(request, upsertMerchantSchema);
    const profile = await saveMerchantProfile(input);
    return ok(profile);
  } catch (error) {
    return handleApiError(error);
  }
}
