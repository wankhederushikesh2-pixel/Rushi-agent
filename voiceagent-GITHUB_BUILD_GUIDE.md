# Voice Agent — GitHub se APK build kijiye (PC ki zaroorat nahi)

Ye guide batati hai ki **sirf phone ke browser** se (ya kisi bhi computer se) GitHub par repo
banakar, code upload karke, GitHub ke cloud par APK build kaise chalayein aur APK phone par
kaise download/install karein.

Isme `.github/workflows/build-apk.yml` file pehle se source zip ke andar hai. Jab aap code
GitHub par push karenge, GitHub Actions khud:

1. Node.js 20 aur Java 17 + Android SDK setup karta hai
2. `npm ci` se dependencies install karta hai
3. `npm run typecheck` se code check karta hai
4. `npx expo prebuild --platform android` se Android project banata hai
5. `./gradlew assembleRelease` se APK banata hai
6. APK ko **Actions → Artifacts** mein aur **Releases** mein bhi daal deta hai

---

## Zaroori cheezein (pehle padh lijiye)

- **GitHub account** chahiye — free: https://github.com/signup
- **Public repo** rakhiye to GitHub Actions bilkul free hai. Private repo mein bhi free
  minutes milte hain (mahine ke 2000 minute), ek build lagbhag 10–20 minute leta hai.
- Build **GitHub ke server par** hota hai, aapke phone par nahi — isliye phone garam nahi
  hoga aur PC ki zaroorat nahi.
- APK **debug key se sign** hota hai (Expo ke default template ke hisaab se). Iska matlab:
  apne phone par install aur use karne ke liye theek hai, lekin Google Play par publish
  karne ke liye alag se signing key chahiye hogi (neeche "Play Store" dekhiye).
- Pehli build mein 10–20 minute lag sakte hain (dependencies download + Gradle build).

---

## Step 1 — GitHub par repo banaiye (phone browser se)

1. Phone browser mein https://github.com kholiye aur login kijiye (account na ho to
   https://github.com/signup se free bana lijiye).
2. Top-right **+** button → **New repository**.
3. **Repository name**: `voice-agent` (kuch bhi naam de sakte hain).
4. **Public** chuniye (free Actions ke liye best).
5. **"Add a README file"** ko tick **na** kijiye (khaali repo chahiye).
6. **Create repository** dabaiye.

## Step 2 — Code upload kijiye

Do tareeke hain — jo aasan lage wo chuniye.

### Tareeka A — Phone browser se (sabse aasan, chhoti files ke liye)

1. `voiceagent-source.zip` ko phone par download kijiye aur unzip kijiye (Files app ya
   ZArchiver se). Andar `voice-agent` folder milega.
2. GitHub par apni repo kholiye → **Add file** → **Upload files**.
3. `voice-agent` folder ke andar ki **saari files aur folders** select kijiye aur drag/upload
   kijiye. Dhyan rahe:
   - `node_modules` folder **upload na kijiye** (bahut bhaari hai, zaroorat nahi).
   - `.github` folder bhi upload hona chahiye — isme workflow file hai. Phone browser kabhi
     kabhi hidden folders (`.` se shuru) upload nahi karta. Agar `.github` upload na ho, to
     Tareeka B use kijiye ya Step 2C dekhiye.
4. Neeche **Commit changes** dabaiye.

> **Zaroori:** `package.json` repo ke **root** mein hona chahiye (ya `voice-agent/` folder
> mein — workflow dono jagah dhoondh leta hai). Zip ko *zip file ke roop mein* upload na
> kijiye, pehle unzip kijiye.

### Tareeka B — GitHub web editor se workflow file alag se banaiye (agar `.github` upload na ho)

1. Repo mein **Add file** → **Create new file**.
2. File name box mein likhiye: `.github/workflows/build-apk.yml` (slash likhte hi GitHub
   folders khud bana dega).
3. Is guide ke saath di gayi `build-apk.yml` file ka poora content copy karke paste kijiye.
4. **Commit changes** dabaiye.

### Tareeka C — Computer/terminal se (agar available ho)

```bash
cd voice-agent
git init
git add .
git commit -m "Voice Agent app"
git branch -M main
git remote add origin https://github.com/<aapka-username>/voice-agent.git
git push -u origin main
```

(`node_modules` `.gitignore` mein hai, isliye push nahi hoga.)

## Step 3 — Build chalaiye

Code push hote hi build **apne aap** shuru ho jata hai (workflow `push` par chalta hai).

Manually chalane ke liye:
1. Repo kholiye → upar **Actions** tab.
2. Left side **Build Android APK** par tap kijiye.
3. Right side **Run workflow** → **Run workflow** dabaiye.
4. Kuch second mein list mein naya run dikhega — uspar tap karke progress dekhiye.

Build ke steps live dikhte hain. **Build Android APK** job par green tick aane ka matlab
APK taiyaar hai. Red cross aaye to us step par tap karke error padhiye (neeche
"Build fail ho to" dekhiye).

## Step 4 — APK download kijiye

APK do jagah milta hai:

**A) Releases se (phone par seedha download — sabse aasan)**
1. Repo ke main page par right side **Releases** par tap kijiye (ya
   `https://github.com/<username>/voice-agent/releases` kholiye).
2. Latest release (`Voice Agent APK build 1`) kholiye.
3. **Assets** mein `voice-agent.apk` par tap kijiye — download shuru ho jayega.

**B) Actions se**
1. **Actions** → latest green run kholiye.
2. Neeche **Artifacts** section mein **voice-agent-apk** par tap kijiye — zip download hogi.
3. Zip unzip karke andar `voice-agent.apk` nikaliye.

## Step 5 — Phone par install kijiye

1. Download ki hui `voice-agent.apk` par tap kijiye.
2. Android pooche **"Install unknown apps"** / **"Allow from this source"** → **Allow**
   (Chrome/Files app ke liye).
3. **Install** dabaiye. Play Protect warning aaye to **Install anyway** chuniye (ye normal
   hai kyunki app GitHub se aaya hai, Play Store se nahi).
4. App khulne par **microphone, contacts, notifications** ki permission maangega — Allow
   kijiye, warna voice command aur "naam se call" kaam nahi karega.

## Step 6 — App use kijiye

App kholiye, mic button dabaiye aur boliye, jaise:
- "Ramesh ko call karo"
- "Ramesh ko message bhejo ki main aa raha hoon"
- "WhatsApp kholo"
- "Wi-Fi settings kholo"
- "10 minute baad dawai yaad dilana"
- "7 baje alarm lagao"
- "Search karo weather in Pune"

---

## Code badalne ke baad dobara build

Agar aap code mein kuch badalna chahte hain:
1. Repo mein file kholiye → pencil (Edit) icon → badlav kijiye → **Commit changes**.
2. Push hote hi naya build apne aap chalega.
3. Naya APK naye Release (`apk-build-2`, `apk-build-3`...) mein milega.
4. Naya APK purane ke upar install ho jayega (same package name hai).

## Build fail ho to kya dekhein

- **"package.json nahi mila"** → code repo ke root mein nahi hai. Zip unzip karke andar ke
  `voice-agent` folder ki files root mein upload kijiye (ya `voice-agent/` folder upload
  kijiye — workflow use bhi dhoondh leta hai).
- **`npm ci` fail** → `package-lock.json` upload hua hai ya nahi check kijiye.
- **Gradle / SDK error** → aksar network ya memory ki wajah se hota hai; **Re-run jobs**
  dabaiye. Phir bhi fail ho to error text screenshot karke bhejiye.
- **Actions tab hi nahi dikh raha / workflow nahi chala** → `.github/workflows/build-apk.yml`
  repo mein sahi jagah par hai ya nahi check kijiye (Tareeka B se dobara banaiye).

## Play Store par publish karna ho to (optional)

GitHub se bana APK debug key se signed hai — Play Store usse accept nahi karega. Play Store
ke liye Expo EAS se production build kijiye (free Expo account + Google Play developer
account, ek baar 25 USD):

```bash
npm install -g eas-cli
eas login
eas init
eas build --platform android --profile production
eas submit --platform android
```

Details: https://docs.expo.dev/submit/android/

## Kya check hua aur kya nahi

- **Check hua:** code type-check hota hai (`npm run typecheck` pass), workflow YAML sahi
  parse hota hai, aur workflow ke steps (Node 20, Java 17, Android SDK, expo prebuild,
  gradlew assembleRelease) standard GitHub-hosted runner par chalne wale hain.
- **Check nahi hua:** yahan sandbox mein APK build nahi kiya ja sakta (phone nahi hai,
  native build block hai), isliye asli GitHub run aur phone par install aapko khud karna
  hoga. Pehli baar build chalane par koi error aaye to screenshot bhejiye — main theek kar
  dunga.
