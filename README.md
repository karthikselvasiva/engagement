# Karthikselvasiva & Hemalatha — Engagement Celebration Slideshow

A luxury cinematic engagement slideshow web experience built with React, TypeScript, Tailwind CSS, Framer Motion, and Google Drive API v3.

## Features

- **Luxury Romantic Aesthetic**: Champagne gold, warm ivory, soft blush pink, and rose gold theme with canvas gold-dust particles, star sparkles, floating hearts, and animated floral corner ornaments.
- **Google Drive API v3 Integration**: Secure server-side `files.list` integration with pagination (`nextPageToken`), image MIME filtering, subfolder chapter detection, and `imageMediaMetadata` aspect-ratio pre-sizing.
- **Responsive Cinema Frames**: Adapts automatically to portrait & landscape photos (`object-contain`, never stretching or cropping faces) with an ambient blurred backdrop across mobile, tablet, laptop, desktop, and 4K Smart TVs/projectors.
- **7 Smooth Transitions & 5 Story Chapters**: Crossfade, Ken Burns, zoom-in, slide, soft blur dissolve, fade, and occasional 3D album flip transitions.
- **Background Music**: Starts on user click with smooth fade-in/fade-out, Play/Pause, Volume, Mute/Unmute, easy URL replacement, local audio file picker, and a built-in romantic piano & strings fallback.
- **Presentation Controls**: Auto-hiding HUD (`H`), Fullscreen (`F`), Play/Pause (`Space`), Previous/Next (`ArrowLeft`/`ArrowRight`), Mute (`M`), and touch swipe navigation.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your Google Drive API key:
   ```env
   GOOGLE_DRIVE_API_KEY=your_google_drive_api_key
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Vite**).
3. Add the following **Environment Variable** in Vercel Project Settings -> Environment Variables:
   - `GOOGLE_DRIVE_API_KEY`: your Google Drive API v3 key (kept private on the Vercel serverless function `/api/drive/photos`).
   - *(Optional)* `VITE_GOOGLE_DRIVE_FOLDER_URL`: override the default Google Drive folder link.
   - *(Optional)* `VITE_BACKGROUND_MUSIC_URL`: URL to your royalty-free or licensed `.mp3` / `.m4a` track.
4. Click **Deploy**. Vercel automatically builds `dist/` and deploys `/api/drive/photos` as a serverless function.
