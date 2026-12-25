# MOAFANS Native

Expo / React Native iOS and Android app. The original static prototype is kept at `../outputs/index.html`.

## Run locally

1. Install Node.js LTS and install dependencies with `npm install` in this folder.
2. Copy `.env.example` to `.env.local` and add the MOAFANS development Supabase URL and publishable key.
3. Run `npm start`, then open the QR code in Expo Go. Use `npm run ios` on macOS with Xcode or `npm run android` with Android Studio for native simulators.
4. Run `npm run typecheck` and `npx expo-doctor` before sharing a build.

Email sign-in and signup use Supabase Auth when credentials are set. Google, Apple, and Kakao buttons remain clearly marked as unavailable until those providers and native redirect URLs are configured in Supabase. No real Supabase credentials are checked in.
