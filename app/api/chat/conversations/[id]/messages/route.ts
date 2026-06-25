import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { MessageRole } from "@/lib/database.types"

// GET /api/chat/conversations/[id]/messages — load message history
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params

  // Verify ownership via the parent conversation row
  const { data: conv, error: convError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (convError || !conv) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const { data, error } = await supabase
    .from("messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", id)
    .neq("role", "system")
    .order("created_at", { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ messages: data })
}

// POST /api/chat/conversations/[id]/messages — persist a message
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  const body = await request.json().catch(() => ({}))

  const role = body.role as MessageRole
  const content = typeof body.content === "string" ? body.content.trim() : ""

  if (!content || !["user", "assistant"].includes(role)) {
    return NextResponse.json({ error: "role and content are required" }, { status: 400 })
  }

  // Verify ownership
  const { data: conv, error: convError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (convError || !conv) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: id, user_id: user.id, role, content } as any)
    .select("id, role, content, created_at")
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // If this is the first user message, use it as the conversation title (truncated)
  if (role === "user") {
    const { data: existing } = await supabase
      .from("conversations")
      .select("message_count")
      .eq("id", id)
      .single()

    // message_count is updated by DB trigger, so before trigger fires it's still 0 or 1
    if (existing && (existing as any).message_count <= 1) {
      await supabase
        .from("conversations")
        // @ts-ignore
        .update({ title: content.slice(0, 100) })
        .eq("id", id)
    }
  }

  return NextResponse.json({ message: data }, { status: 201 })
}
