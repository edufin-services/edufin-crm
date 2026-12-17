import { NextRequest, NextResponse } from "next/server";
import { PushTokenModel } from "@/lib/models";
import { dbConnect } from "@/lib/mongoose";
import { getSession } from "@/lib/session";

// The mobile app registers its phone here to get new-lead alerts, and removes it on sign-out.
async function read(request: NextRequest) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const token = (await request.json().catch(() => null))?.token;
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    return NextResponse.json({ error: "Invalid device token." }, { status: 400 });
  }
  await dbConnect();
  return { token, userId: session.userId ?? "", isAdmin: !!session.isAdmin };
}

export async function POST(request: NextRequest) {
  const device = await read(request);
  if (device instanceof NextResponse) return device;
  await PushTokenModel.updateOne(
    { token: device.token },
    { $set: { ...device, updatedAt: new Date().toISOString() } },
    { upsert: true },
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const device = await read(request);
  if (device instanceof NextResponse) return device;
  await PushTokenModel.deleteOne({ token: device.token, userId: device.userId });
  return NextResponse.json({ ok: true });
}
