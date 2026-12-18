# Mobile App (Expo + React Native)

## Setup
```bash
npm install
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
npx expo start -c
```
Scan the QR code with Expo Go. Then set `EXPO_PUBLIC_API_URL` to your PC's LAN IP (for example `http://192.168.1.50:3000`). `localhost` points to the phone itself. The phone and PC must share Wi-Fi, and port 3000 must be open in the firewall. Android emulator: `http://10.0.2.2:3000`.

After any `.env` change, restart with `npx expo start -c`.

## Features
Login, registration, forgot password, JWT in SecureStore with auto-logout, clock in/out with live timer, breaks with running timer, break-rule warning, planned vs actual, upcoming shifts, history by day and week with status badges, profile with avatar, dark/light theme, shift and break reminders. Loading, error and empty states on every screen.