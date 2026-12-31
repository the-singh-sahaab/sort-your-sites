# Sort Your Sites

A Chrome extension that sorts all your open tabs into windows and groups that **you** define.

If you have 300 tabs open, press one button and get tidy windows: jobs in one, study in another, conferences in another.

![The preview page, with numbered buttons](docs/preview.png)

## Install

1. On this page, press **Code → Download ZIP**, then unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Press **Load unpacked** and choose the unzipped folder that contains `manifest.json`.
5. Press the puzzle-piece icon in the toolbar, then **Sort Your Sites**.

## How does it decide where a tab goes?

Think of someone sorting letters into boxes. For every tab, the extension asks these questions **in this order** and stops at the first "yes":

1. **Did you choose a place for this link yourself?** Then it goes there.
2. **Is the website on one of your lists?** For example, `arxiv.org` is on the Papers list, so every arXiv tab goes to Papers.
3. **Does the tab title contain one of your words?** For example, "Machine Learning **Intern**" contains `intern`, so it goes to Internships.
4. **None of these?** It goes to Others, in the "Not sorted" group.

| Tab | Goes to | Why |
|---|---|---|
| `linkedin.com/feed` | LinkedIn | The website is on the list |
| `linkedin.com/jobs/123` | Applications › Jobs | `linkedin.com/jobs` is more exact than `linkedin.com`, so it wins |
| "Example Fellowship 2027" | Others › Fellowships | The title contains `fellowship` |
| "Easy pasta recipe" | Others › Not sorted | Nothing matched |

Good to know:

- **There is no AI in it.** It follows your lists, so the same tab always goes to the same place.
- It only looks at the **address** and **title** of a tab. It never reads the page itself.
- Only whole words count, so `intern` does not match "international".
- If words from two sections match, the section **higher up** in your list wins.

The preview shows the reason under every tab, so you can always see why it was placed there.

## What the buttons do

The numbers match the picture above.

| | Button | What it does |
|---|---|---|
| 1 | **Back up and sort** | Saves a list of your tabs to your Downloads folder, then moves the tabs into sorted windows. If the backup fails, nothing is moved. |
| 2 | **Sort only ungrouped tabs** | Moves loose tabs into groups you already have. Everything else stays where it is. [More below](#already-have-tab-groups) |
| 3 | **Undo sort** | Undoes the last sort, of either kind. Works until you restart Chrome. |
| 4 | **Backup only** | Saves the list without moving anything. |
| 5 | **Refresh** | Reads your open tabs again. |
| 6 | **Preview** | Shows where each tab will go with "Back up and sort". Use the menu beside a tab to choose a different place for it. |
| 7 | **Ungrouped tabs** | Shows where each loose tab will go with "Sort only ungrouped tabs". |
| 8 | **Customize** | Lets you change the sections. |
| 9 | **Duplicates** | Lists pages that are open more than once. It does not close them. |

After sorting:

![The page after sorting](docs/done.png)

## Already have tab groups?

You don't have to start over. If you opened a few new tabs since your last sort, press **Sort only ungrouped tabs**. Only the loose tabs move. Your windows and groups stay as they are.

![The Ungrouped tabs page](docs/ungrouped.png)

For each loose tab, it looks for a group in this order:

1. **A group named after the tab's section.** An arXiv tab belongs to Study › Papers, so it joins your "Papers" group, or your "Study" group if there is no "Papers".
2. **A group that already has the same website.** If your "Food" group has a page from `cook.example`, the next `cook.example` tab joins it. If two groups are equally likely, it does not guess.
3. **A group whose name is in the tab title.** "Berlin travel guide" joins your "Travel" group.
4. **None of these?** The tab stays where it is.

This only uses groups that are open. Pinned tabs are left alone. No backup file is saved, but **Undo sort** works.

## Make your own sections

![The Customize page, with numbered buttons](docs/customize.png)

| | Button | What it does |
|---|---|---|
| 1 | **Add section** | Adds an empty section at the top. |
| 2 | **Export** | Saves your sections to a file you can share. Links you placed by hand are not included. |
| 3 | **Import** | Loads sections from a file. This replaces your current ones. |
| 4 | **Reset to starter set** | Brings back the original sections. Press twice to confirm. |

**Example:** to collect recipes, press **Add section**, set the window name to `Cooking`, and add `recipe` to the title words.

To put several groups in one window, give their sections the same window name. The starter set does this with Applications › Internships and Applications › Jobs.

## Is it safe?

- Everything stays on your computer. The extension sends nothing anywhere.
- Tabs are **moved**, not closed and reopened, so pages don't reload.
- **Back up and sort** replaces your existing tab groups. **Undo sort** brings them back. To keep your groups, use **Sort only ungrouped tabs**.
- Incognito windows are left alone.
- The backup file lists every open link, so check it before you share it.

| Permission | Why it is needed |
|---|---|
| `tabs` | To read tab titles and addresses |
| `tabGroups` | To name and color groups |
| `storage` | To remember your sections |
| `downloads` | To save the backup file |

## For developers

Plain JavaScript, with nothing to install or build.

- `defaults.js`: the starter sections
- `core.js`: the sorting rules
- `sorter.js`: the page and the tab moving
- `test/`: tests, run with `node --test`

## License

[MIT](LICENSE): you can use, change and share this freely, as long as you keep the license notice.
