# iOS App Publishing Workflow

This directory contains the GitHub Actions workflow for publishing the DASH iOS app using Expo.

## Files

- **`publish-ios.yml`** - Main workflow that builds and publishes the iOS app to Expo
- **`eas.json`** (root) - Expo Application Services configuration for build settings

## Setup Requirements

Before using this workflow, you need to:

### 1. Create an Expo Account
- Go to [https://expo.dev](https://expo.dev) and create an account
- Link your GitHub account to Expo

### 2. Set Up Expo Token
- In Expo Dashboard, generate a personal access token
- Add it to GitHub repository secrets:
  1. Go to your repository Settings → Secrets and variables → Actions
  2. Click "New repository secret"
  3. Name: `EXPO_TOKEN`
  4. Value: Your Expo personal access token

### 3. Configure App Signing (for Production builds)
For production builds to the App Store, you need:
- Apple Developer account
- Provisioning profiles in Expo
- See: https://docs.expo.dev/build/setup/

## Usage

### Option 1: Manual Trigger (Recommended for Testing)
1. Go to Actions tab → "Publish iOS App to Expo"
2. Click "Run workflow"
3. Select build type:
   - `preview` - for testing (can use simulator or ad-hoc)
   - `production` - for App Store submission
4. Click "Run workflow"

### Option 2: Automatic Trigger on Release
- Create a GitHub release: `gh release create v1.0.0`
- Workflow automatically triggers and builds production version

### Option 3: Automatic Trigger on Changes (Optional)
Currently disabled, but the workflow can trigger on:
- Pushes to `main` branch when `app.json` or `src/` changes
- Edit the workflow to enable this

## Build Types

- **Preview**: Faster build, used for internal testing
  - Configuration: `eas.json` → `build.preview.ios`
  - Distribution: internal

- **Production**: Optimized for App Store
  - Configuration: `eas.json` → `build.production.ios`
  - Distribution: store (requires Apple Developer account setup)

## Monitoring Builds

1. Watch the workflow progress in the Actions tab
2. Each job step shows build progress
3. Build logs link to Expo's build service

## Troubleshooting

### Build Fails with "EXPO_TOKEN not found"
- Ensure the token is added to repository secrets
- Token must have proper permissions in Expo account

### Build Fails with "Signing Error"
- For production builds, ensure Apple Developer credentials are configured in Expo
- See: https://docs.expo.dev/build/setup/

### Build Times Out
- Builds can take 10-20 minutes depending on size
- Workflow timeout is set to 60 minutes
- Check Expo build logs for detailed errors

## Resources

- [Expo Build Documentation](https://docs.expo.dev/build/)
- [EAS Build Configuration](https://docs.expo.dev/build-reference/eas-json/)
- [GitHub Actions Documentation](https://docs.github.com/actions)

## Next Steps

1. Commit these files to your repository
2. Add `EXPO_TOKEN` to repository secrets
3. Test the workflow with a manual trigger
4. Configure App Store signing if publishing to production
