# Solfege Melody Randomizer

A classroom web app that generates random melodies in G major (movable Do) for melodic literacy practice.
Built with React, Vite, SVG notation, and the Web Audio API.

The site is fully static: there is no backend, login, database, API key, or paid service. Everything runs in the
visitor's browser, so it works from any public URL and on computers, tablets, and interactive whiteboards.

## Deploy to Cloudflare Pages (free plan)

### Option A (recommended): connect your GitHub repository

This option rebuilds the site automatically every time you push to GitHub.

1. **Put the project on GitHub.** Create a new repository on github.com, then upload this project folder
   (or run `git init`, `git add .`, `git commit -m "Initial commit"`, and push). Do not upload `node_modules/` or `dist/`;
   the included `.gitignore` already excludes them.
2. **Create a Cloudflare account.** Sign up free at https://dash.cloudflare.com/sign-up.
3. **Create the Pages project.** In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
   Authorize GitHub, then select your repository.
4. **Enter the build settings:**

   | Setting                 | Value           |
   | ----------------------- | --------------- |
   | Framework preset        | Vite (or None)  |
   | Build command           | `npm run build` |
   | Build output directory  | `dist`          |
   | Root directory          | (leave blank)   |

5. **Set the Node version (only if the build fails with a Node error).** Under **Environment variables**, add
   `NODE_VERSION` = `22`. The project also includes a `.node-version` file that requests Node 22.
6. Click **Save and Deploy**. When the build finishes, Cloudflare shows a public address such as
   `https://solfege-melody-randomizer.pages.dev`. Open it to confirm the site works.

Future changes: commit and push to GitHub, and Cloudflare redeploys automatically.

### Option B: upload the built folder directly (no GitHub)

1. On your computer, run `npm install` and then `npm run build`. This creates a `dist/` folder.
2. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Upload assets**.
3. Name the project, then drag the **contents** of `dist/` (the `index.html` file and the `assets/` folder) into the upload area.
4. Click **Deploy site**. Each new upload needs to be repeated by hand, and the site is redeployed only when you upload again.

### Free plan notes

- Cloudflare Pages' free plan includes unlimited static sites, unlimited bandwidth for static files, and a monthly build limit.
  Check the current limits on the Cloudflare pricing page, as they can change.
- You can add your own domain later under **Custom domains** in the Pages project. This is optional.

## Run it on your own computer

Requires Node.js 18 or newer (Node 22 is recommended).

    npm install
    npm run dev        # open the local address it prints (usually http://localhost:5173)

Build the production site and check it locally:

    npm run build      # writes the site to dist/
    npm run preview    # serves dist/ at a local address so you can check the production build

## Melody styles

Settings → **4. Melody Style** chooses how notes may follow one another. Changing the style applies the next time you press
GENERATE. Switching staff displays never changes the current melody.

- **Standard melody:** any selected notes, in any order (repeats allowed).
- **Same-pitch beamed eighth notes:** each pair of eighth notes that share a beat (beamed together) has the same pitch.
  Other notes follow the standard rules. Five-line staffs only, because two-line melodies cannot repeat a note.
- **Stepwise + Same-Pitch Eighth Notes:** both rules at once. Every beamed eighth pair shares one pitch, and every move
  between pitches follows the stepwise list below. The stepwise rule applies between pitches; the two notes of a pair are
  identical, so no move happens inside a pair. Five-line staffs only. Some rhythm mixes cannot satisfy both rules (for example,
  Do-Re-Mi with only quarter and eighth notes); the app explains this and suggests a change.
- **Stepwise Melody (No Skips):** only these moves are allowed: Do to Re; Re to Do or Mi; Mi to Re or Sol;
  Sol to Mi or La; La to Sol. Fa is never used in this style because it has no allowed moves. The rule is enforced
  while the pitches are planned, so Do to Mi, Re to Sol, and Mi to La never occur. On the two-line staffs, this style
  uses the same Do-Re-Mi rule as before.

All styles keep the rhythm, rest, first-and-last-note, and measure-length rules.

## Beamed eighth notes

In every melody style, two eighth notes that share a beat (a beamed pair) never skip. A pair must be two different
adjacent notes: Do-Re, Re-Mi, Mi-Fa, Fa-Sol, or Sol-La, in either direction. The same-pitch styles use pairs of the same
note instead. One exception: Sol followed by Mi (Sol-Mi) may be beamed, with both stems pointing down. Mi-Sol, Do-Mi, Re-Sol, Mi-La, and similar pairs never appear. If the selected notes contain no adjacent pair,
eighth notes cannot be used, and the app says so.

## Stem directions

Stems follow the solfege name in every mode: Do, Re, and Mi point up; Sol and La point down. Fa is not covered by
the rule, so it points down with Sol and La.
Two adjacent notes with opposite stems, such as Mi and Fa, are drawn as separate flagged eighths, because one beam cannot
have two stem directions.
The Sol-Mi beam is the one exception to the stem rule: Mi points down only in that beam. An eighth-note beam joins only notes whose stems point the same way;
an eighth whose neighbor has the opposite stem gets its own flag.

## Test the melody logic

    npm test

The tests check that every measure is exactly four beats, only selected notes and rhythms appear,
quarter rests appear only when selected, the one-measure option works, the two-line staffs
are limited to Do, Re, and Mi, and both melody styles follow their rules in every length.

## Project layout

- `index.html`: the page shell
- `src/main.jsx`: starts the React app
- `src/music.js`: pitches, rhythms, and the measure generator (pure logic, no UI)
- `src/Staff.jsx`: SVG notation for the five-line, standard two-line, and color-coded two-line staffs
- `src/Settings.jsx`: settings panel
- `src/App.jsx`: layout, generation, playback state
- `src/audio.js`: Web Audio playback (rests are silent)
- `src/styles.css`: styles, responsive layout, touch-screen sizing, and print styles
- `tests/music.test.js`: logic tests
- `vite.config.js`: build settings (`base: './'` keeps asset paths relative, so the site works at any address)
- `.node-version`, `package.json` (`engines`): Node version for the build

## Troubleshooting

- **Build fails with "Cannot find module" or a Node version error:** set `NODE_VERSION` to `22` in the Pages environment
  variables, then retry the deployment.
- **Page is blank after deploying:** confirm the build output directory is exactly `dist` (not `dist/index.html`).
- **No sound:** browsers block audio until a visitor clicks something. Press PLAY MELODY once; after that it works.
