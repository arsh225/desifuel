# Security policy

## Reporting a vulnerability

Please do not describe a vulnerability in a public issue, discussion or pull request.

On GitHub, open the **Security** tab of this repository and choose **Report a vulnerability**. Only the maintainer can see the report. If that button is missing, open an issue that says only that you have a security report and would like a private channel. Leave out all details.

Include what you found, how to reproduce it, and what it could affect. Never send real passwords, keys or other people's data.

This is a small project without a guaranteed response time. Fixes go to the latest version on `main`.

## What to know about the app

- DesiFuel has no server, accounts or API keys. Its own code makes no network requests.
- The profile, food diary, workouts and weights are kept in the app's local storage on the device (AsyncStorage). The app does not encrypt them.
- **Export** writes a JSON file with profile and progress data, then opens the share sheet. On the web it copies the data to the clipboard. Treat the export as private health data.
