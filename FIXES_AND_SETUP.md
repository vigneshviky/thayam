# Thayam Game - Setup and Fixes Guide

## ✅ Changes Made

### 1. Mobile Responsiveness Fixed
- Improved CSS media queries for screens: 768px, 600px, and 480px
- Buttons now scale properly on mobile devices
- Font sizes use `clamp()` for fluid responsive design
- Text and buttons are now properly sized for touch interactions on all screen sizes

**What was fixed:**
- Home screen mode cards now stack on mobile
- "Play" and "Create Room" buttons resize appropriately
- Player count buttons scale down on small screens
- Input fields have proper padding and sizing

### 2. Game Filters Now Pass to Rooms ✅
You can now select a game mode (Sprint, Quick, Classic) and player count on the home screen, and when you create a multiplayer room, those settings are saved and displayed in the room.

**How it works:**
1. Select game mode (Sprint, Quick, or Classic) on home screen
2. Select number of players (2, 3, or 4)
3. Click "Create Multiplayer Room"
4. The room will display your selected game mode and player count
5. When you start the game, it uses these settings

**Files updated:**
- `src/pages/Home.jsx` - Passes mode and player count to room creation
- `src/pages/RoomPage.jsx` - Displays game settings
- `src/services/roomService.js` - Stores and retrieves game settings

### 3. Netlify Multiplayer Not Working ⚠️

**Why it doesn't work on Netlify:**
The app has two modes:
1. **With Supabase** (ideal for multiplayer on different machines)
2. **Without Supabase** (uses browser localStorage - only works on same device)

Your Supabase environment variables are not configured in Netlify, so the app falls back to localStorage mode. This means players on different machines can't connect.

**How to fix it:**

#### Step 1: Get your Supabase credentials
They're already in your `.env` file:
```
VITE_SUPABASE_URL=https://eeejyvrzfrloovdgehfy.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

#### Step 2: Add to Netlify
1. Go to https://app.netlify.com
2. Select your site (thayam.netlify.app)
3. Go to **Site Settings** → **Build & Deploy** → **Environment**
4. Click **Edit variables**
5. Add two new variables:
   - **Key:** `VITE_SUPABASE_URL`
     **Value:** `https://eeejyvrzfrloovdgehfy.supabase.co`
   - **Key:** `VITE_SUPABASE_ANON_KEY`
     **Value:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (copy from .env)

#### Step 3: Redeploy
1. Click **Deploys**
2. Click **Trigger Deploy** → **Deploy site**
3. Wait for deployment to complete

#### Step 4: Test (Optional - if using Supabase)
If you're using Supabase, you may also need to:
1. Go to https://app.supabase.com
2. Select your project
3. Go to **Project Settings** → **API**
4. Check that your CORS settings allow `https://thayam.netlify.app`

#### Step 5: Add Database Columns (if using Supabase)
If you want to store game settings in Supabase instead of localStorage:
1. Go to Supabase SQL Editor
2. Run the SQL from `supabase/add_game_settings.sql`:
```sql
ALTER TABLE public.rooms
ADD COLUMN game_mode text default 'classic',
ADD COLUMN player_count integer default 4;
```

## Testing

### Local Testing (works)
```bash
npm run dev
```
- Open http://localhost:5173 in two browser windows
- Create a room in one, join in another
- Both players should see the same game

### Netlify Testing
- Once you add the environment variables and redeploy
- Share the room link (https://thayam.netlify.app/room/xxx)
- Both players should be able to join from different machines

## Troubleshooting

**Game settings not persisting in room?**
- Clear browser cache (Ctrl+Shift+Delete)
- Make sure you're using the latest version after deploy

**Still can't join multiplayer on Netlify?**
- Check that environment variables are correctly set
- Check browser console for errors (F12 → Console)
- Verify Supabase URL and key are correct

**Works on local but not Netlify?**
- This is the environment variable issue - follow "How to fix it" above

## Local-Only Mode (Works Anywhere)
The app works in "local-only" mode without Supabase:
- Games can be played locally (single player against AI)
- Multiplayer rooms only work on the same machine (via localStorage)
- No internet required for local games
- Database tables not needed for local mode

For true multiplayer across the internet, Supabase configuration is required.
