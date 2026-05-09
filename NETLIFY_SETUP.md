# Netlify Environment Variables Setup Guide

## ⚠️ Room Creation Error Fixed
The `400 Bad Request` error is now fixed! I removed the database columns from the insertion code, so you can create rooms without that error.

Game settings (mode + player count) are now stored in browser localStorage, so they work locally. To use them permanently with Supabase, follow the steps below.

---

## Setting Environment Variables on Netlify

### Method 1: Via Netlify Dashboard (Recommended)

1. **Go to your Netlify site**
   - Visit https://app.netlify.com
   - Click on your site: **thayam.netlify.app**

2. **Find Build & Deploy Settings**
   - Look in the left sidebar
   - Click **Site settings** (gear icon at the top right might also work)
   - Or go directly to: Settings → Build & deploy → Environment

3. **If you see "Environment variables" section:**
   - Click **Edit variables** button
   - Add the two variables:
     - **Key:** `VITE_SUPABASE_URL`  
       **Value:** `https://eeejyvrzfrloovdgehfy.supabase.co`
     - **Key:** `VITE_SUPABASE_ANON_KEY`  
       **Value:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZWp5dnJ6ZnJsb292ZGdlaGZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5MDAyNTYsImV4cCI6MjA5MTQ3NjI1Nn0.XXsNRZK_OSA9nlgePEmi98y79TjNuBhexvhXkOgGPo0`

4. **Save and Redeploy**
   - Click **Save** or **Deploy**
   - Go to **Deploys** tab
   - Click **Trigger deploy** → **Deploy site**
   - Wait for deployment to complete (usually 1-2 minutes)

---

### Method 2: Via Netlify CLI (If UI doesn't show Environment section)

If you don't see the Environment variables section in the dashboard, use the Netlify CLI:

```powershell
# Install Netlify CLI (if not already installed)
npm install -g netlify-cli

# Login to Netlify
netlify login

# Navigate to your project directory
cd c:\Users\Iron Man\Documents\thayamgame

# Set environment variables
netlify env:set VITE_SUPABASE_URL "https://eeejyvrzfrloovdgehfy.supabase.co"
netlify env:set VITE_SUPABASE_ANON_KEY "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZWp5dnJ6ZnJsb292ZGdlaGZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5MDAyNTYsImV4cCI6MjA5MTQ3NjI1Nn0.XXsNRZK_OSA9nlgePEmi98y79TjNuBhexvhXkOgGPo0"

# Verify they were set
netlify env:list

# Trigger a new deploy
netlify deploy --prod
```

---

### Method 3: Via GitHub (Auto-Deploy)

If your site is connected to GitHub:

1. Go to https://app.netlify.com → Your site → **Integrations** → **Connected to GitHub**
2. Then go to **Site settings** → **Build & deploy** → **Environment**
3. Look for "Environment variables" and add them

Or edit your **netlify.toml** file:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[build.environment]
  VITE_SUPABASE_URL = "https://eeejyvrzfrloovdgehfy.supabase.co"
  VITE_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZWp5dnJ6ZnJsb292ZGdlaGZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5MDAyNTYsImV4cCI6MjA5MTQ3NjI1Nn0.XXsNRZK_OSA9nlgePEmi98y79TjNuBhexvhXkOgGPo0"
```

Then commit and push to GitHub.

---

## Verify Variables Are Set

After deploying, check that variables were applied:

1. In Netlify dashboard, go **Deploys**
2. Click on the latest deploy
3. Click **Logs** → **Deploy log**
4. Look for lines like:
   ```
   $ npm run build
   ...
   Building with environment variables:
   VITE_SUPABASE_URL=https://...
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

---

## Test Multiplayer

Once deployed with environment variables:

1. Open https://thayam.netlify.app
2. On Home screen: Select **Sprint**, select **2 players**
3. Enter name (e.g., "Player 1")
4. Click **Create Multiplayer Room**
5. Share the room link with another person
6. They should be able to join from a different computer

---

## Troubleshooting

**Still getting "Supabase room tables are missing" error?**
- Variables are still not set
- Netlify needs a fresh deploy (the cache might be old)
- Try `Trigger deploy` → `Clear cache and deploy site`

**Can create room locally but not on Netlify?**
- Environment variables not properly set
- Try Method 2 (Netlify CLI) to verify

**Players can't see each other joining?**
- Make sure both are using https://thayam.netlify.app (not localhost)
- Both need to be on the same room link
- Refresh the page if no activity for 5+ seconds

---

## Without Netlify Environment Setup

The app still works in **local-only mode**:
- ✅ Single player games (Sprint, Quick, Classic)
- ✅ Multiplayer on the same device (via localhost)
- ❌ Multiplayer across the internet

This is because localStorage is not shared across devices. To enable true multiplayer, set the environment variables following the methods above.
