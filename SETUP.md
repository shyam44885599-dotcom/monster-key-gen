# MONSTER MOD — 6-Hour Free Key Generator Setup

Is folder me aapka complete **Linkvertise Anti-Bypass + Firebase 6-Hour Key Generator** ready hai.

## Pre-Configured Defaults
- **Linkvertise User ID:** `11571064`
- **Linkvertise Anti-Bypass Auth Token:** `6be6e602121ae8d18a8db6be50423c6d1602a657c6279fd951ec004d37383b5e`
- **Firebase RTDB URL:** `https://monster-mod-ad654-default-rtdb.firebaseio.com`
- **Key Validity:** `6 Hours` (`deviceLimit: 1`, `max_devices: 1`)

---

## Step 1: Vercel par Deploy Karo (100% Free)
1. [vercel.com](https://vercel.com) par free account login karo.
2. Is `key-gen/` folder ko GitHub repo me push karke import karo **ya** computer/Termux me Vercel CLI se deploy karo:
   ```bash
   npx vercel --prod
   ```
3. Deploy ke baad aapko aapki live site URL milegi, jaise:
   `https://monster-keys.vercel.app`

---

## Step 2: Linkvertise Dashboard Connect Karo (Highest Earning + Anti-Bypass)
1. Linkvertise Dashboard me orange **Post & earn** button dabao (Create Link).
2. **Target URL** me daalo:
   ```
   https://YOUR-VERCEL-DOMAIN.vercel.app/claim.html
   ```
   *(Apni actual Vercel URL daalna)*
3. Title & short description daal ke link publish karo aur jo Linkvertise short link mile (`https://link-hub.net/...` ya `https://linkvertise.com/...`), usse copy kar lo.
4. Linkvertise Dashboard ke **Anti-Bypass** tab me verify karo ki **Anti-Bypass Enabled** hai.
5. *(Optional backup)* **Fullscript API** tab me bhi apna domain `YOUR-VERCEL-DOMAIN.vercel.app` add kar sakte ho.

---

## Step 3: Vercel Environment Variables (Important)
Vercel Dashboard → **Project Settings → Environment Variables** me jao aur add karo:

1. `LINKVERTISE_POST_URL` = *(Step 2 me mila aapka Linkvertise short link)*
   - Isse user **Get 6-Hour Free Key** dabate hi seedha aapke Anti-Bypass Target Link par jayega.
2. `FIREBASE_DB_SECRET` = *(Firebase Console → Project Settings → Service accounts → Database secrets)* **YA** `FIREBASE_ADMIN_EMAIL` + `FIREBASE_ADMIN_PASSWORD` + `FIREBASE_API_KEY` (`AIzaSyCkuEqUs5Oi0nUm2Je1Dq-9HpS02BBCSUk`) + `FIREBASE_DB_URL` (`https://monster-mod-ad654-default-rtdb.firebaseio.com`).
   - Kyunki aapki Firebase Rules `/keys/` par public write block karti hain, is se Vercel backend Admin ke roop me safely keys save kar payega.
3. *(Optional)* Agar kabhi Linkvertise token/ID badlo to `LINKVERTISE_USER_ID` aur `LINKVERTISE_AUTH_TOKEN` bhi env var se override kar sakte ho.

Env variables add karne ke baad Vercel me **Redeploy** kar dena — bas aapka key system 100% live!
