# Push notifications — setup guide

The app already sends and handles push notifications (new requests, messages,
"request accepted"). They stay switched off until these one-time steps are
done, because they need **your** Expo and Firebase accounts.

App id (Android package / iOS bundle id): **`com.wakaione.app`**
— change it in `mobile/app.json` *before* step 2 if you want a different one;
it's permanent once the app is published.

---

## 1. Install the Expo build tool and log in

```bash
npm install -g eas-cli
eas login
```

## 2. Link the project to your Expo account

```bash
cd wakai-code-frontend/mobile
eas init
```

This adds `extra.eas.projectId` to `app.json`. The app needs it to get a push
token — without it you'll see *"Push disabled: no EAS projectId"* in the logs.

## 3. Android: connect Firebase (required for Android push)

1. Go to <https://console.firebase.google.com> → **Add project** (any name, Analytics optional).
2. In the project: **Add app → Android**, package name **`com.wakaione.app`** → Register.
3. Download **`google-services.json`** → put it in `wakai-code-frontend/mobile/`.
   It's git-ignored on purpose; don't commit it.
4. Give it to EAS cloud builds:
   ```bash
   eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment development --environment preview --environment production
   ```
5. Let Expo send through Firebase: Firebase → **Project settings → Service accounts →
   Generate new private key** (downloads a JSON — keep it private, never commit it).
   Then:
   ```bash
   eas credentials
   ```
   → **Android** → **development** (repeat later for production) → **Google Service Account** →
   **Manage your Google Service Account Key for Push Notifications (FCM V1)** → upload that JSON.

## 4. iOS (optional — needs a paid Apple Developer account)

Nothing to do by hand: the first `eas build --platform ios` asks to log in to
Apple and sets up the push key for you.

## 5. Build and install a development build

Expo Go **cannot** receive push notifications. Build the app once:

```bash
eas build --profile development --platform android
```

When it finishes, open the link on your phone and install the APK.
(Alternative with Android Studio installed: `npx expo run:android`.)

Then start the dev server as usual (`npx expo start`) and open the project in
the newly installed **Wakai One** app instead of Expo Go.

## 6. Check it works

1. In the dev build, log in as the **owner** and allow notifications when asked.
2. Put the app in the background (or lock the phone).
3. From another device (Expo Go is fine for this side), log in as a **client**
   and send a chat request.
4. The owner's phone should show **"New chat request"**. Tap it → it opens the request.
5. Accept it, then send a message from the client → a message notification arrives
   (not shown as a banner if that chat is already open on screen).

### If nothing arrives

| Symptom | Fix |
|---|---|
| Log says *no EAS projectId* | Run step 2, then rebuild |
| Log says *Push registration skipped (denied)* | Allow notifications for Wakai One in phone settings |
| Token registers but Android gets nothing | FCM V1 key missing — redo step 3.5 |
| Works on Wi-Fi only | The backend URL in `mobile/api/baseUrl.js` is a local IP; phones on mobile data can't reach it |

You can also test delivery directly with Expo's tool: <https://expo.dev/notifications>
(paste the device's push token — the backend stores it in the `pushtokens` collection).
