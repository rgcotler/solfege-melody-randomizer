# Put the Solfege Melody Randomizer on GitHub and Cloudflare Pages (free)

This guide uses only free accounts. You never need a terminal or to write code.
Cloudflare Pages connects to GitHub, and every change you upload to GitHub is published to your website automatically.

## Part 1: Unzip the project on your computer

1. Find `solfege-melody-randomizer.zip` in your Downloads folder.
2. Right-click it and choose **Extract All** (Windows) or double-click it (Mac).
3. You now have a folder called `solfege-melody-randomizer`. Open it.
4. Inside, you should see these items (this is what gets uploaded):

   | Item | Type |
   | --- | --- |
   | `src` | folder |
   | `tests` | folder |
   | `index.html` | file |
   | `package.json` | file |
   | `package-lock.json` | file |
   | `vite.config.js` | file |
   | `README.md` | file |
   | `GITHUB_SETUP.md` | file (this guide) |
   | `.gitignore` | file (hidden on some computers, see Part 4) |
   | `.node-version` | file (hidden on some computers, see Part 4) |

**Do not upload** a `node_modules` or `dist` folder. They are not in the zip, and `.gitignore` tells GitHub to ignore them.

## Part 2: Create a free GitHub account

1. Open https://github.com/signup in your web browser.
2. Enter your email address and click **Continue**.
3. Create a password and click **Continue**.
4. Choose a username (for example, `yourname-solfege`). It will appear in your website's GitHub address, so pick something you're happy with.
5. Answer the optional questions or click **Skip personalization**.
6. Check your email for a verification code, type it in, and click **Verify**.
7. On the plan page, choose **Continue for free** (the Free plan). You do not need to enter payment information.

## Part 3: Create a new public repository

A repository (or "repo") is a project folder stored on GitHub.

1. Sign in at https://github.com.
2. Click the **+** icon at the top right, then click **New repository**.
3. Fill in the form:
   - **Repository name:** `solfege-melody-randomizer`
   - **Description** (optional): `Solfege melody randomizer for classroom use`
   - **Visibility:** select **Public**
   - **Add a README file:** leave this **unchecked**
   - **Add .gitignore:** leave this as **No .gitignore** (your project already has one)
   - **Choose a license:** leave as **None**
4. Click **Create repository**.

You will land on an empty repository page. Leave it open for Part 4.

## Part 4: Upload the project files

1. On the empty repository page, click the link **uploading an existing file**.
   (If you are already in a repository that has files, click **Add file** → **Upload files** instead.)
2. Open the `solfege-melody-randomizer` folder from Part 1 in a second window.
3. **Important:** select the *contents* of that folder, not the folder itself.
   - Click in the window, press **Ctrl+A** (Windows) or **Command+A** (Mac) to select everything inside.
   - Drag the selected items into the GitHub upload area in your browser.
   - Why this matters: if you drag the folder itself, GitHub creates an extra `solfege-melody-randomizer` folder inside your repository, and Cloudflare cannot find `package.json` and the build fails.
4. **Hidden files:** `.gitignore` and `.node-version` may not appear in your selection because your computer hides files that start with a dot.
   - Windows: in File Explorer, open the **View** tab and tick **Hidden items**.
   - Mac: in Finder, press **Command+Shift+.** (period) to show hidden files.
   - Or skip this and create them on GitHub instead (see the box below).
5. Wait for the file list to finish loading. The upload limit is 100 files at a time, and this project has about 18.
6. Scroll down to **Commit changes**. In the message box, type `Initial upload of Solfege Melody Randomizer`.
7. Make sure **Commit directly to the main branch** is selected.
8. Click **Commit changes**.

You should now see `src`, `tests`, `package.json`, and the other files at the top level of the repository. If you see a single folder named `solfege-melody-randomizer` instead, delete it and repeat step 3.

> **If you cannot see the hidden files:** click **Add file** → **Create new file**. In the name box, type `.gitignore` (starting with a dot), then paste in this text:
>
> ```
> node_modules/
> dist/
> *.log
> .DS_Store
> ```
>
> Click **Commit changes**, and repeat with a file named `.node-version` containing one line: `22`.

### Updating files later

Click the file you want to change, click the pencil icon to edit it, or use **Add file** → **Upload files** to replace files. Each commit (save) is published to your website automatically.

## Part 5: Connect the repository to Cloudflare Pages

1. Create a free Cloudflare account at https://dash.cloudflare.com/sign-up. Verify your email when prompted.
2. In the Cloudflare dashboard, click **Workers & Pages** in the left menu.
3. Click **Create application**, then choose the **Pages** tab and click **Connect to Git**.
4. Click **Connect GitHub**. A GitHub window opens asking you to authorize Cloudflare.
   - Choose **Only select repositories**, pick `solfege-melody-randomizer`, and click **Install & Authorize**. This limits Cloudflare's access to this one project.
5. Back in Cloudflare, select `solfege-melody-randomizer` from the list and click **Begin setup**.
6. On the **Set up builds and deployments** page, enter these settings exactly:

   | Setting | Value |
   | --- | --- |
   | Project name | `solfege-melody-randomizer` (this sets your web address) |
   | Production branch | `main` |
   | Framework preset | **Vite** (or **React (Vite)** if listed) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory (advanced) | **leave blank** |

   Cloudflare fills in the build command and output directory automatically when you pick the Vite preset. Check that they match the table.

7. Click **Save and Deploy**.
8. Wait 1 to 3 minutes. When the status shows **Success**, click the link shown (it looks like `https://solfege-melody-randomizer.pages.dev`). That is your public website.

If the status shows **Failed**, click the failed deployment and read the log. The most common cause is a Node version error. Fix it by going to your Pages project → **Settings** → **Environment variables** → **Add variable**, with name `NODE_VERSION` and value `22`, then click **Retry deployment** from the Deployments tab.

## Part 6: Automatic updates

Once connected, the site updates by itself:

1. Make a change on GitHub (edit a file or upload a new one, then click **Commit changes**).
2. Cloudflare sees the new commit on the `main` branch and builds the site again.
3. Within a few minutes, the public address shows the new version.

Check progress in Cloudflare under **Workers & Pages** → your project → **Deployments**.

**Tip:** make small, separate uploads so that you can tell what changed if something goes wrong. To undo a change, open the file on GitHub, click **History**, and use the older version.

## Troubleshooting

- **Build fails with "Missing script: build" or "package.json not found":** the files were uploaded inside an extra folder. Repeat Part 4, step 3.
- **Build fails with a Node or engine error:** add `NODE_VERSION` = `22` (see Part 5).
- **Page is blank:** confirm the build output directory is exactly `dist`, with no `/` or `index.html` after it.
- **Sound does not play on the first click:** this is normal for browsers. Press PLAY MELODY once and it will work.
- **Cloudflare cannot see the repository:** go to https://github.com/settings/installations, find Cloudflare Pages, and make sure `solfege-melody-randomizer` is selected.
