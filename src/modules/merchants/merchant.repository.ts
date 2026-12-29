import { connectToDatabase } from "@/lib/db/mongoose";
import {
  MERCHANT_SINGLETON_KEY,
  MerchantModel,
  type MerchantDocument,
} from "@/modules/merchants/merchant.model";
import type { UpsertMerchantInput } from "@/modules/merchants/merchant.schema";

export async function findPrimaryMerchant(): Promise<MerchantDocument | null> {
  await connectToDatabase();
  return MerchantModel.findOne({ singletonKey: MERCHANT_SINGLETON_KEY }).lean();
}

export async function upsertPrimaryMerchant(
  input: UpsertMerchantInput,
): Promise<MerchantDocument> {
  await connectToDatabase();

  const updateFields: Record<string, unknown> = {
    singletonKey: MERCHANT_SINGLETON_KEY,
    name: input.name,
    displayName: input.displayName,
    contactNumber: input.contactNumber,
    currency: input.currency,
    payNowConfig: {
      enabled: input.payNowConfig.enabled,
      ...(input.payNowConfig.uen ? { uen: input.payNowConfig.uen } : {}),
      ...(input.payNowConfig.mobileNumber
        ? { mobileNumber: input.payNowConfig.mobileNumber }
        : {}),
      ...(input.payNowConfig.displayName
        ? { displayName: input.payNowConfig.displayName }
        : {}),
    },
  };

  const unsetFields: Record<string, 1> = {};
  if (input.email) {
    updateFields.email = input.email;
  } else {
    unsetFields.email = 1;
  }

  const doc = await MerchantModel.findOneAndUpdate(
    { singletonKey: MERCHANT_SINGLETON_KEY },
    {
      $set: updateFields,
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();

  if (!doc) {
    throw new Error("Failed to upsert merchant profile");
  }

  return doc;
}
