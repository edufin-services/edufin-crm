import { dbConnect } from "@/lib/mongoose";
import { normalizeStage } from "@/lib/constants";

// Map CRM Stage to Website progressStep (0 to 8)
export function mapCrmStageToProgressStep(
  stage: string,
  lead?: {
    preferredUniversity1?: string;
    preferredUniversity2?: string;
    admissionLetter?: { url?: string } | null;
    invitationLetter?: { url?: string } | null;
    visaDocuments?: Array<{ url?: string }>;
  }
): number {
  const normStage = normalizeStage(stage);

  switch (normStage) {
    case "Initial Contact":
    case "Connected":
    case "Interested":
    case "Proposal":
      return 0;
    case "Registration":
      return lead?.preferredUniversity1 || lead?.preferredUniversity2 ? 2 : 1;
    case "Admission Letter":
      return lead?.admissionLetter?.url ? 3 : 2;
    case "2nd Payment":
      return 4;
    case "OTC":
      return 5;
    case "Invitation":
      return lead?.invitationLetter?.url ? 6 : 5;
    case "3rd Payment":
      return 7;
    case "Visa Process":
      return Array.isArray(lead?.visaDocuments) && lead.visaDocuments.length > 0 ? 8 : 7;
    case "2027":
    case "Trash":
      return 0;
    default:
      return 0;
  }
}

export async function syncLeadToWebsiteProcess(lead: any): Promise<void> {
  try {
    const email = String(lead.email || lead.secondaryEmail || "").trim().toLowerCase();
    if (!email) {
      // Cannot sync without student email identifier
      return;
    }

    const conn = await dbConnect();
    const client = conn.connection.getClient();
    const edufinDb = client.db("edufin");
    const processesCol = edufinDb.collection("processes");

    const escEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existing = await processesCol.findOne({
      $or: [
        { email },
        { email: { $regex: new RegExp(`^${escEmail}$`, "i") } },
      ],
    });

    const normStage = normalizeStage(lead.stage);

    // Build docs array for the student's process page
    const currentDocs = existing?.docs || [];
    let updatedDocs = [...currentDocs];

    const upsertDoc = (
      stepIndex: number,
      docName: string,
      docObj: { name?: string; url?: string; uploadedAt?: string; source?: string } | null | undefined
    ) => {
      if (!docObj?.url || docObj.source === "website") return;

      const idx = updatedDocs.findIndex(
        (d: any) =>
          d.stepIndex === stepIndex &&
          String(d.docName || "").trim().toLowerCase() === docName.toLowerCase()
      );
      const newDocEntry = {
        stepIndex,
        docName,
        fileName: docObj.name || docName,
        mimeType: docObj.url.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg",
        uploadedAt: docObj.uploadedAt || new Date().toISOString(),
        status: "approved",
        data: docObj.url,
      };

      if (idx >= 0) {
        updatedDocs[idx] = newDocEntry;
      } else {
        updatedDocs.push(newDocEntry);
      }
    };

    const removeDoc = (stepIndex: number, docName: string) => {
      updatedDocs = updatedDocs.filter(
        (d: any) =>
          !(
            d.stepIndex === stepIndex &&
            String(d.docName || "").trim().toLowerCase() === docName.toLowerCase()
          )
      );
    };

    // 1. Admission Letter (stepIndex 2)
    if (lead.admissionLetter?.url) {
      upsertDoc(2, "Admission Letter", lead.admissionLetter);
    } else if (existing && lead.admissionLetter === null) {
      removeDoc(2, "Admission Letter");
    }

    // 2. 2nd Installment Invoice (stepIndex 3)
    if (Array.isArray(lead.invoices) && lead.invoices.length > 0) {
      upsertDoc(3, "2nd Installment Receipt", lead.invoices[lead.invoices.length - 1]);
    }

    // 3. OTC Invoice (stepIndex 4)
    if (Array.isArray(lead.otcInvoices) && lead.otcInvoices.length > 0) {
      upsertDoc(4, "OTC Receipt", lead.otcInvoices[lead.otcInvoices.length - 1]);
    }

    // 4. Invitation Letter (stepIndex 5)
    if (lead.invitationLetter?.url) {
      upsertDoc(5, "Invitation Letter", lead.invitationLetter);
    } else if (existing && lead.invitationLetter === null) {
      removeDoc(5, "Invitation Letter");
    }

    // 5. Visa Charges Invoice (stepIndex 6)
    if (Array.isArray(lead.thirdPaymentInvoices) && lead.thirdPaymentInvoices.length > 0) {
      upsertDoc(6, "Visa Charges Receipt", lead.thirdPaymentInvoices[lead.thirdPaymentInvoices.length - 1]);
    }

    // 6. Visa Documents (stepIndex 7)
    if (Array.isArray(lead.visaDocuments) && lead.visaDocuments.length > 0) {
      upsertDoc(7, "Visa Document", lead.visaDocuments[lead.visaDocuments.length - 1]);
    }

    // Compute progressStep from CRM stage and uploaded milestone docs
    let finalStep =
      normStage === "Trash" || normStage === "2027"
        ? (existing?.progressStep ?? 0)
        : mapCrmStageToProgressStep(lead.stage, lead);

    const rawStageLower = String(lead.stage || "").toLowerCase();
    if (rawStageLower.includes("success") || rawStageLower.includes("confirmed")) {
      finalStep = 8;
    }

    const updateFields: any = {
      updatedAt: new Date(),
      submittedForVerification: false,
      submittedStepIndex: null,
      docs: updatedDocs,
      progressStep: finalStep,
    };

    if (lead.preferredUniversity1 !== undefined) updateFields.university1 = lead.preferredUniversity1 || "";
    if (lead.preferredUniversity2 !== undefined) updateFields.university2 = lead.preferredUniversity2 || "";

    if (lead.firstPayment !== undefined && lead.firstPayment > 0) updateFields.registrationFee = lead.firstPayment;
    if (lead.secondPayment !== undefined && lead.secondPayment > 0) updateFields.installment2 = lead.secondPayment;
    if (lead.otcAmount !== undefined && lead.otcAmount > 0) updateFields.otc = lead.otcAmount;
    if (lead.thirdPaymentAmount !== undefined && lead.thirdPaymentAmount > 0) updateFields.installment3 = lead.thirdPaymentAmount;

    if (existing) {
      await processesCol.updateOne(
        { _id: existing._id },
        { $set: updateFields }
      );
    } else {
      await processesCol.insertOne({
        userId: lead.id,
        email,
        name: lead.name || "",
        createdAt: new Date(),
        ...updateFields,
      });
    }

    console.log(`[website-sync] Synced lead ${lead.name} (${email}) to stage ${lead.stage} (website step ${finalStep})`);
  } catch (err) {
    console.error("[website-sync Error]:", err);
  }
}
