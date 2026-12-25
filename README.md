<div align="center">

<img src="assets/icon.png" alt="DesiFuel icon: a steel thali with three coloured bowls" width="112" />

# DesiFuel

**Know what's on your thali.**

A calorie, protein and workout tracker built around everyday Indian food.<br />
It works offline, with no account.

[![CI](https://github.com/arsh225/desifuel/actions/workflows/ci.yml/badge.svg)](https://github.com/arsh225/desifuel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-FFBF1F.svg)](LICENSE)
[![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-14181B.svg)](https://docs.expo.dev/versions/v58.0.0/)

[Preview](#app-preview) · [Features](#features) · [Getting started](#getting-started) · [Usage](#using-the-app) · [Architecture](#architecture) · [Contributing](#contributing)

</div>

## App preview

| Today | Add food | Describe a meal |
|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="250" alt="Today screen: a thali showing 394 kcal left, with bowls for protein, carbs and fat" /> | <img src="docs/screenshots/add-food.png" width="250" alt="Add food screen with search, diet filters and a list of Indian dishes" /> | <img src="docs/screenshots/describe-meal.png" width="250" alt="An estimate of 503 kcal for 100 g paneer and 2 roti, with each food listed" /> |
| The bowls fill as you eat | 117 dishes in household servings | Type a meal, check what was counted |

| Diary | Workout plan | Progress |
|:---:|:---:|:---:|
| <img src="docs/screenshots/diary.png" width="250" alt="Diary screen listing breakfast and lunch with calories and macros" /> | <img src="docs/screenshots/workout-plan.png" width="250" alt="A four-week balanced workout plan with exercises for each day" /> | <img src="docs/screenshots/progress.png" width="250" alt="Progress screen with a weight chart falling to 64 kg" /> |
| Every meal, day by day | A plan for your time and equipment | Weight and intake trends |

<details>
<summary>More screens: onboarding, profile and desktop</summary>

| Your daily plan | You |
|:---:|:---:|
| <img src="docs/screenshots/onboarding.png" width="250" alt="Last onboarding step showing daily calorie, macro and water targets" /> | <img src="docs/screenshots/profile.png" width="250" alt="Profile screen with daily targets and personal details" /> |

<img src="docs/screenshots/desktop.png" width="780" alt="The Today screen in a desktop browser, with side navigation" />

</details>

<sub>Real screens from the running web version, filled with invented demo data.</sub>

## About

Many calorie trackers think in packaged foods and cups. DesiFuel thinks in rotis, katoris and thalis. You can log "2 roti and 1 katori dal tadka" as you would say it, or tap a ready-made plate such as dal chawal.

It is for people who eat mostly Indian food and want to see their calories and protein without weighing everything. You answer a few questions, get daily targets, log meals and workouts, and follow the trend over weeks.

## Features

**Log food the way you eat it**
- 117 Indian dishes across 13 categories, with servings such as 1 roti, 1 katori or 1 plate
- 14 ready-made plates and combos that log several dishes in one tap
- Search, categories, veg, egg and non-veg filters, saved dishes and recent dishes
- Describe a meal in plain words, with amounts like "100g paneer" or "half katori dal"
- Copy the previous day's meals

**See where the day stands**
- Calories, protein, carbs and fat against your targets, plus water
- Suggestions for high-protein foods that fit your remaining calories
- A logging streak and a week at a glance

**Move**
- 35 activities, from surya namaskar and kabaddi to weight training, with estimated calories burned
- Four-week workout plans built from your focus, days, session length, equipment and preferences
- Tick off exercises and give feedback after a session

**Follow your progress**
- Weight, calorie, macro, water and activity charts for 7, 30 or 90 days
- JSON export

**Ask and be reminded**
- An in-app assistant for meal estimates, today's workout and progress questions
- Meal, water and workout reminders with quiet hours, in the phone app only

> [!NOTE]
> The "AI" features are rules written in TypeScript, not a language model. They run on the device and send nothing to a server. They understand common phrasing, not free conversation.

## Tech stack

| Layer | Technology | Role |
|---|---|---|
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19 | One codebase for Android, iOS and web |
| Language | TypeScript 6 | |
| Navigation | Expo Router | File-based screens in `src/app` |
| State and storage | React context, AsyncStorage | Saves everything on the device |
| Validation | Zod | Checks the food data when it loads |
| Graphics | react-native-svg, React Native Animated | Thali, charts and motion |
| Device features | expo-notifications, expo-haptics, expo-file-system, expo-sharing | Reminders, touch feedback and export |
| Builds | Expo CLI, EAS Build | Local and cloud builds |

There is no backend, database server, login or third-party API.

## Architecture

Screens read and change data through one store, which saves to the device. The estimator, planner and assistant are plain TypeScript modules.

```mermaid
flowchart LR
  UI["Screens<br/>src/app"] <--> Store["Store<br/>src/store.tsx"]
  Store <--> Device[("AsyncStorage<br/>on the device")]
  UI --> Ask["Assistant<br/>ai-unified.ts"]
  UI --> Meal["Meal estimator<br/>ai-nutrition.ts"]
  UI --> Plan["Workout planner<br/>ai-workout.ts"]
  Ask --> Meal
  Ask --> Plan
  Meal --> Foods[["foods.json"]]
  Plan --> Moves[["exercises.ts"]]
```

```text
src/
├── app/           Screens and navigation (Expo Router)
│   ├── (tabs)/    Today, Diary, Move, Progress, You
│   ├── add-food.tsx
│   └── onboarding.tsx
├── components/    UI kit, thali, charts, sheets and assistant
├── data/          Dishes, combos, exercises and tips
├── hooks/         Food data, estimates, plans and reminders
├── lib/           Meal estimator, workout planner and assistant rules
├── store.tsx      Profile, diary and target calculations
├── theme.ts       Colours, type and spacing
└── types.ts
scripts/           Checks run by npm test
docs/screenshots/  Images in this README
```

The visual rules are in [DESIGN.md](DESIGN.md).

## Getting started

### You need

- [Node.js](https://nodejs.org) 24, the version used for testing and CI, with npm
- To run on a phone: [Expo Go](https://expo.dev/go) with SDK 58 support, or a build of your own
- For local Android builds: Android Studio with the Android SDK, and JDK 17
- For local iOS builds: a Mac with Xcode

### Install and run

```bash
git clone https://github.com/arsh225/desifuel.git
cd desifuel
npm ci
npm start
```

Press `w` for the web version or `a` for an Android emulator, or scan the QR code with your phone.

### Commands

| Command | What it does |
|---|---|
| `npm start` | Starts the development server |
| `npm run web` | Opens the web version |
| `npm run android` | Builds and runs the native Android app |
| `npm run ios` | Builds and runs the native iOS app |
| `npm run typecheck` | Checks types |
| `npm run lint` | Runs ESLint |
| `npm test` | Checks how meal descriptions turn into quantities |

### Build for release

**Web:** creates a static site in `dist/`.

```bash
npx expo export -p web
```

**Android APK with EAS:** needs a free [Expo account](https://expo.dev/signup).

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview
```

`app.json` holds the maintainer's EAS project ID. It is an identifier, not a password, but you cannot build with it. In your own fork, delete `extra.eas.projectId` before you run `init`. Choose your own `android.package` name too if you plan to publish.

**iOS:** the project is set up for iOS but has not been tested there. You will need to add an `ios.bundleIdentifier` to `app.json`.

## Configuration

There are no environment variables or API keys, so there is no `.env` file to create. If you add a service that needs credentials, keep secret keys on a server. Anything bundled into a mobile or web app can be read by its users. `.env` files are ignored by Git and must never be committed.

## Using the app

1. **Set up.** Enter your age, height, weight, activity, goal and food preference. DesiFuel works out [daily targets](docs/screenshots/onboarding.png) with the Mifflin-St Jeor formula.
2. **Log a meal.** Tap **+**, choose the meal, then pick a [dish](docs/screenshots/add-food.png), a thali combo or **Describe it**. Check [what was counted](docs/screenshots/describe-meal.png) before you add it.
3. **Check your day.** [Today](docs/screenshots/home.png) shows what is left. The [Diary](docs/screenshots/diary.png) shows each meal and lets you remove entries or go back a day.
4. **Move.** Log an activity in **Move**, or [build a plan](docs/screenshots/workout-plan.png) and work through it.
5. **Review.** Log your weight once a week and watch the trend in [Progress](docs/screenshots/progress.png).
6. **Set reminders.** In the phone app, open **You** and turn on notifications.

Your data stays on the device. Uninstalling the app or clearing browser data removes it, and there is no backup or sync. The export is for your own records and cannot be imported back.

## Health and accuracy

- Nutrition values are approximate. Real dishes vary with ingredients, oil, portion size and cooking.
- Estimates from a description can misread a food or an amount. Check them before you log.
- Calorie targets and calories burned come from general formulas and may not suit you.
- Adapt workouts to your ability, and stop if something hurts.

DesiFuel is a habit tool, not medical or dietary advice. Talk to a doctor or dietitian before big changes, especially if you are pregnant, under 18, or have a health condition or a history of disordered eating.

### Known limitations

- Some dishes have wrong weights for multi-piece servings. For example, "2 idlis" in the dish list logs 40 g instead of 80 g. **Describe it** counts these correctly.
- Android may deliver reminders up to an hour late to save battery.
- "Delete all data" clears the profile and diary but keeps reminder settings.
- Tested on an Android 15 emulator and in Chrome. Not tested on iOS.

## Roadmap

**Implemented:** everything under [Features](#features).

**In progress:** nothing at the moment.

**Ideas, not commitments:**
- Correct the multi-piece serving weights
- Test and support iOS properly
- Import an export, so data can move between devices
- More regional dishes

## Contributing

Fork the repository, create a branch, run `npm run typecheck`, `npm run lint` and `npm test`, then open a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for details. Food data corrections are especially useful.

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md). Do not post them in public issues, and never include passwords or keys.

## License

[MIT](LICENSE). Fonts and libraries keep their own licenses.

## Credits

- [Expo](https://expo.dev), [React Native](https://reactnative.dev) and the open-source packages in [package.json](package.json)
- [Anek](https://fonts.google.com/specimen/Anek+Latin) typefaces by Ek Type, under the SIL Open Font License
- [Ionicons](https://ionic.io/ionicons), through `@expo/vector-icons`
- Dish entries name the reference they are based on: mostly the Indian Food Composition Tables (IFCT 2017), with a few from NIN and USDA. The values are approximations. These organisations do not endorse DesiFuel.

## Support

Questions, bugs and ideas are welcome in [GitHub issues](https://github.com/arsh225/desifuel/issues).

---

<div align="center">
<sub>DesiFuel. Made for Indian kitchens. · <a href="#desifuel">Back to top</a></sub>
</div>
