# Contributing to DesiFuel

Bug fixes, food data corrections and focused improvements are welcome. For anything large, open an issue first so we can agree on the approach.

## Set up

You need [Node.js](https://nodejs.org) 24 with npm. You do not need any keys or accounts.

```bash
git clone https://github.com/arsh225/desifuel.git
cd desifuel
npm ci
npm start
```

Press `w` for the web version or `a` for an Android emulator, or scan the QR code with [Expo Go](https://expo.dev/go). To build the native Android app, install Android Studio and JDK 17, then run `npm run android`.

## Make a change

1. Fork the repository and create a branch: `git checkout -b fix/idli-serving`
2. Keep the change focused on one thing.
3. Run the checks:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

   Lint currently reports some warnings and no errors. Please do not add new ones.
4. Try the change in the running app, on a phone-sized screen.
5. Open a pull request and fill in the template.

## Good to know

- **Expo:** add packages with `npx expo install <package>` so the version matches the SDK. Read the docs for the SDK version in `package.json`, because APIs change between releases.
- **Routes:** every file in `src/app/` is a screen. Components, hooks and logic live outside it.
- **Native folders:** `android/` and `ios/` are generated. Change `app.json` instead of editing them.
- **Design:** [DESIGN.md](DESIGN.md) has the colours, type and component rules.
- **Food data:** dishes are in `src/data/foods.json`, with nutrition per 100 g. `servingLabel` and `servingGrams` describe one usual serving. Name your source in the pull request. Do not copy a dataset unless its license allows it.
- **Quantity parsing:** if you change `src/lib/ai-nutrition.ts`, add the phrase you fixed to `scripts/check-ai-quantities.mjs`.

## License

By contributing, you agree that your work is released under the [MIT License](LICENSE).
