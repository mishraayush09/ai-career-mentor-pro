import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const audioBlob = formData.get('audio') as Blob
    const sessionId = formData.get('sessionId') as string
    const messageId = formData.get('messageId') as string

    if (!audioBlob || !sessionId) {
      return NextResponse.json(
        { error: 'Audio blob and session ID are required' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Convert blob to buffer
    const buffer = await audioBlob.arrayBuffer()
    const uint8Array = new Uint8Array(buffer)

    // Upload to Supabase storage
    const fileName = `voice-${sessionId}-${messageId}-${Date.now()}.webm`
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('interview-voice-messages')
      .upload(`${user.id}/${fileName}`, uint8Array, {
        contentType: 'audio/webm',
        upsert: false,
      })

    if (uploadError) {
      console.error('Storage upload error:', uploadError)
      return NextResponse.json(
        { error: 'Failed to upload voice message' },
        { status: 500 }
      )
    }

    // Get signed URL for the uploaded file
    const { data: urlData } = supabase.storage
      .from('interview-voice-messages')
      .getPublicUrl(`${user.id}/${fileName}`)

    return NextResponse.json({
      success: true,
      voiceUrl: urlData.publicUrl,
      fileName,
      messageId,
    })
  } catch (error) {
    console.error('Voice streaming error:', error)
    return NextResponse.json(
      { error: 'Failed to process voice message' },
      { status: 500 }
    )
  }
}
