# 🚀 Quick Start: Groq Llama 4 Maverick Setup

## Step 1: Get Your Groq API Key (2 minutes)

1. Visit **[console.groq.com](https://console.groq.com/)**
2. Click "Sign Up" (it's free!)
3. Verify your email
4. Go to "API Keys" in the left sidebar
5. Click "Create API Key"
6. Copy your key (starts with `gsk_`)

## Step 2: Configure Environment (1 minute)

1. Create `.env.local` in your project root:
   ```bash
   touch .env.local
   ```

2. Add your Groq API key:
   ```env
   GROQ_API_KEY=gsk_your_actual_key_here
   ```

3. (Optional) Add other required keys:
   ```env
   # Voice Generation
   ELEVENLABS_API_KEYS=your_elevenlabs_key

   # Transcription
   DEEPGRAM_API_KEY=your_deepgram_key
   ```

## Step 3: Install & Run (1 minute)

```bash
# Install dependencies (if not already done)
npm install

# Start development server
npm run dev
```

The app will open at **http://localhost:3000**

## Step 4: Test Video Analysis (1 minute)

1. **Upload a video**:
   - Click the "Upload" tool in the sidebar
   - Select any MP4/WebM video (< 60 seconds recommended)

2. **Watch the magic**:
   - Browser extracts 4 frames automatically
   - Frames sent to Llama 4 Maverick
   - Script streams back in real-time
   - Edit and refine as needed

3. **Generate voice**:
   - Go to "Voice Studio" tab
   - Click "Generate Voice"
   - Apply to timeline

4. **Export**:
   - Click "Export Video" in the header
   - Download your final video!

## What You Should See in Console

When uploading a video, look for these logs:

```
📹 Extracting frames from video for Llama 4 Maverick...
📹 Extracting 12 frames (every 5s) from 60.0s video
✅ Extracted frame 1/12 at 0.0s
✅ Extracted frame 2/12 at 5.0s
✅ Extracted frame 3/12 at 10.0s
...
✅ Extracted frame 12/12 at 55.0s
✅ Successfully extracted 12 frames
✅ Extracted 12 frames (1.2 MB)
🔑 Attempting with Groq key 1/1 (ending in ...xyz)
🤖 Calling Llama 4 Maverick with 12 frames...
✅ Groq key 1 succeeded! Streaming response...
```

**Note**: Frame count varies by video length:
- 20s video → 4 frames
- 60s video → 12 frames
- 120s video → 20 frames (capped)

## Troubleshooting

### ❌ "Groq API key not configured"
**Fix**: Restart your dev server after adding `.env.local`:
```bash
# Ctrl+C to stop
npm run dev
```

### ❌ "No video frames detected"
**Fix**: 
- Ensure video is a valid MP4/WebM file
- Try a different/shorter video
- Check browser console for errors

### ❌ Rate limit errors
**Fix**: 
- You've hit 1,000 requests for the day
- Wait 24 hours or add more API keys:
```env
GROQ_API_KEYS=key1,key2,key3
```

## Expected Performance

| Video Length | Frames Extracted | Frame Extraction | Script Generation | Total Time |
|--------------|------------------|------------------|-------------------|------------|
| 20 seconds   | 4 frames         | ~2 seconds       | ~4 seconds        | ~6 seconds |
| 60 seconds   | 12 frames        | ~3 seconds       | ~8 seconds        | ~11 seconds |
| 120 seconds  | 20 frames (max)  | ~4 seconds       | ~12 seconds       | ~16 seconds |

**Frame Strategy**: 1 frame every 5 seconds (capped at 20 frames max)

## Daily Limits

✅ **Groq (Llama 4)**: 1,000 requests/day  
✅ **ElevenLabs**: Varies by plan  
✅ **Deepgram**: 12,000 minutes/month free

## Need Help?

1. **Check logs**: Browser console (F12) shows detailed info
2. **Verify API key**: Make sure it starts with `gsk_`
3. **Review docs**: See `docs/VIDEO_ANALYSIS.md` for details
4. **Test connection**: Try a simple 10-second video first

## What's Different from Gemini?

| Feature | Old (Gemini) | New (Llama 4) |
|---------|--------------|---------------|
| Upload | Entire video | Variable frames (1 per 5s) |
| Size | 100MB+ | ~50KB-2MB (depends on length) |
| Limit | 20/day | 1,000/day |
| Speed | Slow (compression) | Fast (no compression) |
| Coverage | Full video | Key moments (every 5s) |

## Success Checklist

- [ ] Groq API key added to `.env.local`
- [ ] Dev server restarted
- [ ] Video uploaded successfully
- [ ] 4 frames extracted (check console)
- [ ] Script generated and displayed
- [ ] No errors in console

## Next Steps

Once working:
1. **Add voice**: Configure ElevenLabs for voice generation
2. **Add captions**: Configure Deepgram for transcription
3. **Customize**: Edit scripts, adjust settings
4. **Export**: Download your final videos!

---

**Total Setup Time**: ~5 minutes  
**Difficulty**: Easy ✅  
**Cost**: $0 (Free tier)
