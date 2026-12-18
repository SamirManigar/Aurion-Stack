# Aura Studio 🎬

A powerful, AI-enhanced video editing platform built with Next.js, designed for creating professional-quality videos with AI-powered features.

## ✨ Features

- **🎥 Video Editor**: Timeline-based video composition and editing
- **🎙️ AI Voice Generation**: High-quality voiceovers powered by ElevenLabs
- **📝 Auto Transcription**: Generate accurate captions with Deepgram AI
- **🎨 Visual Effects**: Professional editing tools and effects
- **🔐 User Authentication**: Secure sign-in with Clerk
- **⚡ Real-time Preview**: Instant playback of your edits

## 🚀 Getting Started

### Prerequisites

- Node.js 20+ installed
- npm or yarn package manager
- API keys for third-party services (see Configuration below)

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd aura-studio
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Copy `.env.example` to `.env.local`:
   ```bash
   copy .env.example .env.local  # Windows
   # or
   cp .env.example .env.local    # Mac/Linux
   ```

4. **Add your API keys** to `.env.local`:
   
   ```env
   # Clerk Authentication
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key
   CLERK_SECRET_KEY=your_clerk_secret
   
   # Deepgram for Transcription (Get $200 free credits!)
   DEEPGRAM_API_KEY=your_deepgram_key
   
   # ElevenLabs for Voice Generation
   ELEVENLABS_API_KEYS=your_elevenlabs_key
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser** to [http://localhost:3000](http://localhost:3000)

## 🔑 API Key Setup

### Deepgram (Transcription)
1. Sign up at [https://console.deepgram.com/](https://console.deepgram.com/)
2. Get **$200 in free credits** (~433 hours of transcription!)
3. Create an API key from the dashboard
4. Add to `.env.local` as `DEEPGRAM_API_KEY`

**Pricing**: $0.0077/minute ($0.46/hour) after free credits

### Google Gemini (Video Analysis)
1. Sign up at [https://ai.google.dev/](https://ai.google.dev/)
2. Create one or more API keys (each gets 1500 req/day)
3. Add to `.env.local` as `GOOGLE_GENERATIVE_AI_API_KEYS=key1,key2,key3`

**Model**: Gemini 2.0 Flash - Fast, efficient video analysis
**Free tier**: **1500 requests/day per key**
**Multi-key support**: Automatically switches to next key when one exhausts quota!

### ElevenLabs (Voice Generation)
1. Sign up at [https://elevenlabs.io/](https://elevenlabs.io/)
2. Get your API key from settings
3. Add to `.env.local` as `ELEVENLABS_API_KEYS`

**Tip**: You can add multiple keys separated by commas for automatic fallback

### Clerk (Authentication)
1. Sign up at [https://dashboard.clerk.com/](https://dashboard.clerk.com/)
2. Create a new application
3. Copy your API keys
4. Add to `.env.local`

## 🛠️ Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **UI**: React 19, TailwindCSS 4
- **Video Processing**: FFmpeg, Remotion
- **AI Services**: 
  - Deepgram (Transcription)
  - ElevenLabs (Voice)
- **Authentication**: Clerk
- **State Management**: Zustand
- **Type Safety**: TypeScript

## 📁 Project Structure

```
aura-studio/
├── src/
│   ├── app/              # Next.js app router pages
│   │   ├── api/          # API routes
│   │   ├── sign-in/      # Authentication pages
│   │   └── page.tsx      # Main editor page
│   ├── components/       # React components
│   │   ├── editor/       # Video editor components
│   │   ├── studio/       # Studio UI components
│   │   └── common/       # Shared components
│   ├── core/             # Core logic (FFmpeg, etc.)
│   └── lib/              # Utilities and services
│       └── deepgram.ts   # Deepgram transcription
├── public/               # Static assets
└── .env.local           # Environment variables (not in git)
```

## 🎯 Key Features Explained

### AI Transcription
Upload any video and automatically generate accurate, timestamped captions using Deepgram's Nova-3 model. Captions are automatically split into short, readable segments perfect for social media.

### AI Voice Generation
Create professional voiceovers with ElevenLabs' natural-sounding AI voices. Customize voice settings for stability, clarity, and similarity to get the perfect tone.

### Timeline Editor
Drag-and-drop interface for precise video editing. Add multiple layers, adjust timing, and preview changes in real-time.

## 🧪 Development

### Build for production
```bash
npm run build
```

### Start production server
```bash
npm run start
```

### Linting
```bash
npm run lint
```

## 📝 License

This project is private and proprietary.

## 🤝 Contributing

This is a private project. Contact the project owner for contribution guidelines.

## 💡 Support

For issues or questions, please contact the development team.

---

**Built with ❤️ for content creators**
