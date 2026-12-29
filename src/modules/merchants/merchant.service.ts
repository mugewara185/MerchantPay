import { DEFAULT_CURRENCY } from "@/lib/money/sgd";
import type { MerchantDocument } from "@/modules/merchants/merchant.model";
import {
  findPrimaryMerchant,
  upsertPrimaryMerchant,
} from "@/modules/merchants/merchant.repository";
import type {
  MerchantProfileDto,
  UpsertMerchantInput,
} from "@/modules/merchants/merchant.schema";

function mapMerchantToDto(doc: MerchantDocument): MerchantProfileDto {
  return {
    id: doc._id.toString(),
    configured: true,
    name: doc.name,
    displayName: doc.displayName,
    contactNumber: doc.contactNumber,
    ...(doc.email ? { email: doc.email } : {}),
    currency: doc.currency === "SGD" ? "SGD" : DEFAULT_CURRENCY,
    payNowConfig: {
      enabled: doc.payNowConfig?.enabled ?? false,
      ...(doc.payNowConfig?.uen ? { uen: doc.payNowConfig.uen } : {}),
      ...(doc.payNowConfig?.mobileNumber
        ? { mobileNumber: doc.payNowConfig.mobileNumber }
        : {}),
      ...(doc.payNowConfig?.displayName
        ? { displayName: doc.payNowConfig.displayName }
        : {}),
    },
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

export async function getMerchantProfile(): Promise<MerchantProfileDto> {
  const merchant = await findPrimaryMerchant();
  if (!merchant) {
    return {
      id: null,
      configured: false,
      name: "",
      displayName: "",
      contactNumber: "",
      currency: DEFAULT_CURRENCY,
      payNowConfig: {
        enabled: false,
      },
      createdAt: null,
      updatedAt: null,
    };
  }

  return mapMerchantToDto(merchant);
}

export async function saveMerchantProfile(
  input: UpsertMerchantInput,
): Promise<MerchantProfileDto> {
  const saved = await upsertPrimaryMerchant(input);
  return mapMerchantToDto(saved);
}
