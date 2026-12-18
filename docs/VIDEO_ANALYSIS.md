# 🎥 Video Analysis with Llama 4 Maverick

## Overview

Aura Studio now uses **Groq's Llama 4 Maverick** for video analysis instead of Google Gemini. This provides:

- ✅ **1,000 requests per day** (vs Gemini's 20/day limit)
- ✅ **Blazing fast inference** (Groq's models are optimized for speed)
- ✅ **Multimodal vision** capabilities
- ✅ **Free tier** with generous limits

## How It Works

### Frame-Based Analysis Strategy

Since Groq doesn't accept video files directly, we use a smart frame extraction approach:

1. **Frontend**: Browser extracts frames at 5-second intervals using HTML5 Canvas
2. **Backend**: Frames are sent to Llama 4 Maverick vision model
3. **AI Analysis**: Model analyzes frames and generates voiceover script
4. **Streaming**: Script streams back in real-time

**Examples:**
- 20-second video → 4 frames
- 60-second video → 12 frames  
- 100-second video → 20 frames (capped at max)

### Architecture

```
┌──────────────┐
│  User Video  │
└──────┬───────┘
       │
       ▼
┌────────────────────────────┐
│ Frame Extractor            │  ← Browser-side (frameExtractor.ts)
│ - 1 frame per 5 seconds    │
│ - Max 20 frames            │
│ - 512x288, JPEG 70%        │
└──────┬─────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ API Route: /api/ai/analyze  │  ← /app/api/ai/analyze/route.ts
│ - Receives frames           │
│ - Groq API key rotation     │
└──────┬──────────────────────┘
       │
       ▼
┌────────────────────────────────────┐
│ Groq: Llama 4 Maverick             │
│ meta-llama/llama-4-maverick-17b... │
│ - Multimodal vision model          │
│ - Streams response                 │
└──────┬─────────────────────────────┘
       │
       ▼
┌──────────────────┐
│ Voiceover Script │
└──────────────────┘
```

## Setup

### 1. Get Your Groq API Key

1. Visit [console.groq.com](https://console.groq.com/)
2. Sign up for a free account
3. Navigate to API Keys section
4. Create a new API key

### 2. Configure Environment Variables

Copy `.env.local.example` to `.env.local`:

```bash
cp .env.local.example .env.local
```

Add your Groq API key:

```env
GROQ_API_KEY=gsk_...
```

For multiple keys (optional rotation):

```env
GROQ_API_KEYS=gsk_key1,gsk_key2,gsk_key3
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Run Development Server

```bash
npm run dev
```

## Usage

1. **Upload Video**: Click "Import Media" in the sidebar
2. **Analysis**: Video is automatically analyzed:
   - 4 frames are extracted in the browser
   - Frames sent to Llama 4 Maverick
   - Script streams back in real-time
3. **Review Script**: Edit generated voiceover script
4. **Generate Voice**: Use ElevenLabs to create audio
5. **Export**: Merge audio with video

## Technical Details

### Frame Extraction (`frameExtractor.ts`)

```typescript
// Extract frames: 1 per 5 seconds
const frames = await extractFramesFromVideo(file, {
  frameInterval: 5,    // 1 frame every 5 seconds
  maxFrames: 20,       // Maximum 20 frames (prevents huge payloads)
  width: 512,          // Frame width
  height: 288,         // Frame height
  quality: 0.7,        // JPEG quality (0-1)
  format: 'jpeg'       // Output format
});

// Alternative: Fixed frame count (legacy)
const frames = await extractFramesFromVideo(file, {
  frameCount: 4,       // Extract exactly 4 frames
  width: 512,
  height: 288,
  quality: 0.7,
  format: 'jpeg'
});
```

### API Call

```typescript
const response = await fetch('/api/ai/analyze', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: "Your prompt here...",
    frames: frames  // Array of base64 data URLs
  })
});
```

## Rate Limits

| Provider | Model | Limit | Used For |
|----------|-------|-------|----------|
| **Groq** | Llama 4 Maverick | 1,000 RPD | Video Analysis |
| ElevenLabs | Various | Varies | Voice Generation |
| Deepgram | Nova-2 | 12,000 min/month | Transcription |

## Advantages Over Gemini

| Feature | Gemini Flash | Llama 4 Maverick |
|---------|--------------|------------------|
| Daily Limit | ~20 videos | ~1,000 videos |
| Speed | Moderate | Very Fast |
| Input | Full video | 4 frames |
| Payload Size | 100MB+ | ~200KB |
| Cost | Free (limited) | Free (generous) |

## Troubleshooting

### "No video frames detected"
- Ensure video file is valid (MP4, WebM, etc.)
- Check browser console for frame extraction errors
- Try a shorter video (< 60 seconds recommended)

### "All Groq API keys exhausted"
- Wait 24 hours for quota reset
- Add multiple API keys from different accounts
- Check [Groq status page](https://status.groq.com/)

### Frame extraction timeout
- Video may be corrupted or too large
- Try re-encoding the video
- Reduce video duration

## Migration from Gemini

**Old System** (deprecated):
- Compressed entire video
- Sent 100MB+ payloads
- Limited to 20 requests/day
- Used `@ai-sdk/google`

**New System**:
- Extracts 4 frames (~200KB total)
- Sends lightweight payload
- 1,000 requests/day limit
- Uses `groq-sdk`

## Files Changed

- ✅ `/app/api/ai/analyze/route.ts` - Groq integration
- ✅ `/app/project/[projectId]/page.tsx` - Frame extraction
- ✅ `/core/utils/frameExtractor.ts` - Frame utility
- ✅ `.env.local.example` - Updated env vars
- ❌ Removed Gemini dependencies

## Future Enhancements

- [ ] Adaptive frame count based on video duration
- [ ] Frame quality optimization
- [ ] Parallel frame extraction
- [ ] Cache extracted frames
- [ ] Support for video URLs (not just files)

## Support

For issues or questions:
- Check [Groq Documentation](https://console.groq.com/docs)
- Review browser console logs
- Verify API key configuration

---

**Last Updated**: January 18, 2026  
**Llama 4 Maverick Model**: `meta-llama/llama-4-maverick-17b-128e-instruct`
