# Car Wash Tracker v2.1 — Single-repository GitHub JSON Sync

This version supports storing the website and shared JSON data in one GitHub repository. All existing v2.0 tracker, billing, payment and synchronization features are retained. A separate unpublished private data repository remains supported for users wanting privacy.

## Repository layout

```text
car-wash-tracker/
├── index.html     # Complete web application
└── data.json      # Shared wash and payment records
```

The empty data.json uses the same schema as v2.0. Never overwrite an existing data.json with the empty template when upgrading.

## Important privacy and security considerations

A public GitHub repository is publicly readable. In this one-repository design, anyone may read your wash dates, billing settings, payment records, device labels and Git history. A file published as part of a GitHub Pages site may also be accessible to site visitors, even when its source repository is private. Do not put personal identifiers or sensitive information into the shared JSON. Use generic device names like Mobile and Laptop. If you require data privacy, use a **separate, unpublished private data repository** instead.

A fine-grained token with Contents: Read and write can update files across the entire selected repository, including index.html, not just data.json. The app itself writes only data.json. Restrict the token to this one repository, use a limited lifetime, preferably create a separate token per device, and revoke tokens if exposed. Never put a token in index.html, data.json, Git history, screenshots, backups or a chat message. Do not give untrusted users access to modify your app repository.

## Setup: single public repository

### 1. Create the repository

Go to https://github.com/new and create:

- Repository name: car-wash-tracker
- Visibility: Public
- Initialize with README so main exists.

### 2. Upload the files

Upload these two files to the repository root using Add file → Upload files:

- index.html
- data.json

Commit to main. If data.json already contains records, keep it and upload only the new index.html. The app can create data.json on its first successful connection if it is missing.

### 3. Publish the web application

Open Settings → Pages → Build and deployment.

- Source: Deploy from a branch
- Branch: main
- Folder: /(root)

Click Save. Wait for the publishing workflow, then use the URL shown in GitHub Pages settings.

For GitHub owner surajpjoshi and repository car-wash-tracker, the expected address is:

https://surajpjoshi.github.io/car-wash-tracker/

### 4. Create a restricted fine-grained token

Open https://github.com/settings/personal-access-tokens/new.

| Field | Value |
| --- | --- |
| Token name | Car Wash Mobile / Car Wash Laptop |
| Expiration | Limited lifetime (for example 90 days) |
| Resource owner | Your GitHub account |
| Repository access | Only select repositories → car-wash-tracker |
| Repository permissions | Contents: Read and write |

Metadata read access is automatically included. Use a different fine-grained token for each device when possible. Copy the token directly into the app on that device. Do not share the token.

### 5. Connect each device

Open the same Pages URL on mobile and laptop, click Connect, and configure:

| Setting | Example |
| --- | --- |
| GitHub owner | surajpjoshi |
| GitHub repository | car-wash-tracker |
| Branch | main |
| Device name | Mobile or Laptop |
| Fine-grained token | Your device's token |

Read and tick the public-data acknowledgment if you accept that your data is public. Without this acknowledgment, the app refuses to write to public repositories. Click Connect & sync and wait for Synced.

By default, credentials are session-only: refresh in the same tab is supported, but closing the tab may require re-entry. The optional Remember token on this trusted device saves it in browser storage without encryption, so it is less secure and is not recommended for shared devices. Keep it unchecked if possible. Disconnect token removes the saved credential; pending changes are retained on that device. If a token expires or is revoked, enter a replacement in Connection.

## Daily usage

1. Mark a date green on mobile. The edit saves locally and syncs to data.json.
2. Wait for Synced.
3. On the laptop click Sync, or wait for the next automatic check while the page is visible (about 30 seconds).
4. The laptop displays the same green date and the latest device and timestamp.
5. Tap a green date again to undo the wash mark. Sundays and future dates cannot be marked.

The app uses GitHub's latest file SHA to merge changes, retries concurrent writes, and queues offline edits. Changes to different dates are merged. Conflicting updates to the same date follow the last successfully synced edit. Use one active app tab per device to avoid competing copies of the local offline queue. Sync changes before switching repositories or clearing storage. GitHub Pages branch publishing may rebuild when data.json is committed; updates are retrieved directly through the GitHub API, rather than waiting for a website rebuild.

## Payment and billing

- Default monthly fee: ₹500.
- Billing period: 11th to the 10th of the next month. Change the start day or fee in Settings.
- Sundays excluded from daily-rate calculation.
- Amount due = monthly fee ÷ eligible non-Sunday days × number of washed eligible days.
- Final amount is rounded to two decimal places.
- Previous billing periods and paid/unpaid payment snapshots are available.
- Recording payment only saves a record; it does not send money.
- Settings affect previous cycle calculations, but previously saved payment snapshots retain the recorded amount.
- Export backup produces data and settings only, with no token.
- Merge backup accepts previous v1 and v2 files and merges the supplied dates, payments and settings after confirmation.

## Upgrade from v2.0

Keep the existing data file. Replace only index.html. Existing connection details and pending changes are preserved on the same browser origin, and the JSON schema is unchanged. An existing private connection will continue to work. To switch to a public single repository, sync pending changes, export a backup, connect to the new repository with public-data acknowledgment, and merge the backup if you want to transfer previous records. Do not make an existing private repository public just to migrate.

## Testing

Optional Node.js simulated integration test: run `node test-sync.cjs` after extracting the package.

The tests check calendar calculations, public-repository acknowledgment, shared JSON sync across two simulated devices, concurrent writes, undo, offline recovery, deduplication on repeated writes, payment snapshots, deleted-file protection and private-repository compatibility. The test also verifies that the app writes only to the data.json endpoint and does not include credentials in persisted data.

Actual GitHub API synchronization and mobile/browser appearance must be verified after deployment with the user's repository and restricted credentials.

## Official documentation

- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents
