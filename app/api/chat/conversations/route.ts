import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET /api/chat/conversations — list conversations for the current user
export async function GET() {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, last_message_at, message_count, created_at")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(50)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ conversations: data })
}

// POST /api/chat/conversations — create a new conversation
export async function POST(request: Request) {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json().catch(() => ({}))
  const title: string = (body.title ?? "New conversation").slice(0, 200)

  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_id: user.id, title } as any)
    .select("id, title, last_message_at, message_count, created_at")
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ conversation: data }, { status: 201 })
}
