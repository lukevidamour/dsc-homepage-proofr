# DSC homepage, client proof

The Data Storage Corporation homepage design as a standalone site for review. Potting Shed, job 38214.

- `index.html` is the homepage. `sting.html` is the logo sting, full screen (press space to replay).
- One password opens both. Luke has it. Only its hash is in this repository, never the password itself.
- Hidden from search engines (noindex and robots.txt) and behind a password screen. The screen keeps casual
  visitors out; it is a curtain, not security, so nothing confidential goes in here.
- The share price is sample data (the close on 1 Dec 2026) and says so on the page.

## Put it online (GitHub Desktop)

1. Open **GitHub Desktop**. Choose **File > Add Local Repository…**, click **Choose…**, pick this
   `dsc-homepage-proof` folder and click **Add Repository**.
2. GitHub Desktop says the folder isn't a Git repository yet. Click **create a repository**, keep the name
   `dsc-homepage-proof`, and click **Create Repository**.
3. Click **Publish repository**. In **Organization**, pick **PottingShed**. Keep **Keep this code private** ticked
   (GitHub Pages works on a private repository on the studio's paid plan, as it does for the Invensa proof).
   Click **Publish Repository**.
4. On github.com, open the repository and go to **Settings > Pages**. Under **Build and deployment**, set **Source**
   to **Deploy from a branch**, **Branch** to **main** and **/ (root)**, and click **Save**.
5. After a minute or two the address appears at the top of that page:
   `https://pottingshed.github.io/dsc-homepage-proof/`. Open it, enter the password, and share the link and the
   password in Basecamp. The logo sting is the same address with `sting.html` on the end.

## Updating

The design lives in the main project (`site/`). This folder is built from it, so don't edit it by hand.

1. Ask Claude to rebuild the proof, or run `python3 tools/proof/build_proof.py` from the project folder.
   - New password: `python3 tools/proof/build_proof.py --password newword`
   - Share image at the published address (do this once it's live):
     `python3 tools/proof/build_proof.py --url https://pottingshed.github.io/dsc-homepage-proof/`
2. In GitHub Desktop, type a **Summary** (for example "Proof update, 3 Dec"), click **Commit to main**, then
   **Push origin**. The site updates within a couple of minutes.

## For Jamie (the build)

- Plain HTML, CSS and vanilla JS. The full handover and section map are in the main project's `HANDOVER.md`.
- Remove for launch: the password screen (marked `PROOF GATE` in the page head, the `.gate` block at the top of
  `<body>` and its script), the noindex tag and `robots.txt`.
