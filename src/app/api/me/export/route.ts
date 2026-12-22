import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Lets a signed-in user download everything the platform stores about them (export_my_data, RLS applies). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return NextResponse.json({ error: "export_failed" }, { status: 500 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="writing-academy-data.json"`,
      "Cache-Control": "no-store",
    },
  });
}
