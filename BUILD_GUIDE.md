# Voice Agent — apne phone par app kaise laayein

Ye folder **Voice Agent** ka poora source code hai (Expo / React Native app, package id
`com.rushikesh.voiceagent`). Yahan ise installable file mein build nahi kiya gaya: Android ya
iOS app ko ek build service se build aur sign karna padta hai, aur wo build aapke apne free
account se hota hai.

Neeche ke steps ke liye ek computer chahiye (Windows, macOS ya Linux) jis par **Node.js 20 ya
us se naya** ho (https://nodejs.org). Android Studio, Java ya Mac ki zaroorat nahi.


## GitHub se APK build (PC ki zaroorat nahi)

Is folder mein `.github/workflows/build-apk.yml` pehle se hai. Code GitHub par push karte hi
GitHub Actions cloud par APK build karke use **Releases** aur **Actions → Artifacts** mein
daal deta hai. Phone ke browser se bhi poora kaam ho jata hai. Poori step-by-step Hinglish
guide alag file `voiceagent-GITHUB_BUILD_GUIDE.md` mein hai.

## Android: installable APK paayein (free)

1. https://expo.dev/signup par free account banaiye.
2. Is folder ko unzip kijiye, usme terminal kholiye, aur chalaiye:

   ```bash
   npm install
   npm install -g eas-cli
   eas login
   eas init
   eas build --platform android --profile preview
   ```

   - `eas init` pehli baar project ko aapke account se jodta hai; **Yes** kahiye.
   - Naya Android keystore banane ko pooche to **Yes** kahiye. Expo use sambhal kar rakhta
     hai, isliye har agla build usi key se sign hota hai aur update ki tarah install hota hai.
3. Build Expo ke cloud par chalta hai. Free account low-priority queue mein rehta hai, busy
   time par ek ghante se zyada lag sakta hai.
   Khatam hone par terminal aur expo.dev ka page ek link aur QR code dikhata hai.
   Use apne Android phone par kholiye, `.apk` download kijiye aur install kijiye (Android
   pooche to browser ke liye "install unknown apps" allow kijiye).

Free plan mein mahine ki kuch builds milti hain (Android ki lagbhag 15, dekhiye
https://expo.dev/pricing).

## iPhone aur app stores (optional)

- **iPhone** ke liye Apple Developer Program membership chahiye (99 USD/saal). Phir
  `eas build --platform ios --profile production` aur `eas submit --platform ios` chalaiye,
  aur TestFlight se install kijiye. Details: https://docs.expo.dev/submit/ios/
- **Google Play** ke liye developer account chahiye (ek baar 25 USD). Phir
  `eas build --platform android --profile production` aur `eas submit --platform android`
  chalaiye. Details: https://docs.expo.dev/submit/android/

## Jo settings aapko bharni pad sakti hain

- `.env.example` → `.env` banaiye aur `EXPO_PUBLIC_API_URL` bhariye agar app kisi server se
  baat karti hai. `.env` ki values app ke andar chali jaati hain aur app rakhne wala koi bhi
  padh sakta hai: wahan password ya secret key kabhi na daaliye.
- `app.json` → `name` (icon ke neeche dikhne wala naam), `version`, aur `assets/images/` ki
  icon files.

## Kya check hua aur kya nahi

Delivery se pehle check hua: code type-check hota hai aur Android ka JavaScript bundle
compile hota hai. Check nahi hua: asli phone par chalana. Install ki hui app ko share karne se
pehle test kijiye, aur kuch galat chale to screenshot ke saath bataiye.
