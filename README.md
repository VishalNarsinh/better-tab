# BetterTab Personal

This personal edition is based on Rahul Codes’ BetterTab at commit `1d36196`. It keeps the original MIT license. There is no automatic update check, release installer or folder write access.

## Install and update

1. Extract the ZIP into a dedicated folder you plan to keep.
2. In Chrome 114 or later, open `chrome://extensions` and enable Developer mode.
3. Choose **Load unpacked** and select the folder containing `manifest.json`.
4. Open a new tab and confirm the new-tab override if prompted.

For updates, review changes on the personal branch, run `node tests/privacy.test.mjs` with Node 24, and keep a backup of the previous build. Replace the files in the same dedicated folder with the reviewed build and click Reload on the extension card. Keep the folder path stable to retain local data. Only import backups you trust.

## Privacy and access

No site access is granted at install. The manifest allows optional HTTPS requests for user-selected hosts. Chrome grants host access across the origin, even when the widget uses only a specific path. Review permissions in the extension’s Details page. Revoking a widget permission there may require reconnecting it. A website that allows cross-origin requests can still receive ordinary web requests without a browser host grant.

- **Settings → Privacy and access** controls Gmail, device location and online icons. All start off. Changing these settings reloads the new tab.
- **Gmail** requires adding the Gmail accounts widget. It reads signed-in Gmail inbox feeds to identify accounts and caches email addresses and account slots locally.
- **Weather** supports a manually chosen city. Open-Meteo receives city searches and forecast coordinates rounded to two decimal places. To use your device, enable Device location first.
- **Icons** use local letter tiles by default. Online lookup can contact app sites, Apple, Google and Brandfetch with site addresses, domains or names. Manual icon lookup can request access to a specific site.
- **Settings → Keep watching** has separate switches for Netflix, Prime Video and Hotstar. Reload streaming tabs after changes. Hiding the row only changes its visibility. Turn off each service to stop collection and clear its stored progress and artwork. Prime requests access across several regional Amazon sites.
- **Connected widgets** contact GitHub, Pinterest, your calendar provider, GitLab or Jira. GitLab, Jira and Pinterest credentials use Chrome session storage and require reconnection after restart or extension reload. Calendar feed URLs remain in local extension storage. Protect your browser profile and exported backups, which may contain notes, shortcuts and widget preferences.
- **3D wallpaper** downloads the depth model from Hugging Face on request. Processing runs locally. Search and shortcuts open your chosen sites. Remote images can contact their hosts.

### Spotify on the new tab

Choose **+ → Widgets → Spotify**. Drag the header to move the widget. Drag any edge or corner to resize it from two to four columns and up to six rows at four columns wide. Press Escape to cancel. In grid mode, drag vertically to snap one row at a time. At four columns wide, 5×4 sits halfway between 4×4 and full height. Right-click the widget and choose **Appearance** to change the size (rows × columns). **6×4** keeps the 4×4 width and fills the available height on either side, leaving room for any dock controls directly underneath. **2×4** is the wide player. Use the same menu to change the theme (Glass, Spotify, Dark or Clear). Choose **Settings** to position or hide the artwork, choose the opening Premium view and toggle the artist, progress bar, shuffle and repeat controls. Each widget saves its own preferences.

The widget supports two independent connections.

**Playback without an open website** uses Spotify Connect. Open Spotify on your phone or desktop and start a song, then choose Devices → Refresh in the widget. You can close the Spotify website. The extension controls a playback device and cannot independently stream full songs when no device is connected. In tab uses the official Spotify embed and may be preview-only.

**Player controls** — Use the heart to save or remove the current track in Liked Songs. Existing users should disconnect under Devices and reconnect once to grant Spotify library write access. Tall cards show volume and mute directly on Player when the device supports volume. Smaller cards keep volume in Devices. Glass and Spotify themes fade between album colours. On wider cards, use Aa and the alignment button to enlarge or centre lyrics for the current panel.

**Lyrics** appear on the Premium Player when the card has at least 300 px of height and 205 px of width. Try 5×4 or 6×4 if there is room. Choose Enable on the lyrics card to share the track name, first artist, album and duration with LRCLIB over HTTPS. Spotify credentials stay out of these requests. Synced lyrics highlight as you listen. Click a line to seek or use the expand button to focus on the lyrics. Coverage varies and some tracks have only plain text. Turn off on the card revokes lyric lookup. These are third-party lyrics.

**Premium Library** runs directly in the widget. While signed in, the widget starts on **Player** by default. Use **Library** to browse and **Devices** for volume, device switching and disconnecting. To sign in for the first time, use the following steps. Open Spotify Connect setup (choose **Library** if using Web Player mode) and copy the redirect URI shown there. Create a Web API app at [Spotify for Developers](https://developer.spotify.com/dashboard), save that URI exactly, then enter the Client ID in the widget and click **Connect**. Never enter the client secret. Spotify must allow your account to use the app. The extension uses OAuth with PKCE. The public Client ID stays on this computer. Tokens expire with the browser session or when Chrome reloads the extension. **Disconnect** removes the session credentials and API permissions.

Library opens with recent plays. Search for tracks, browse liked songs and playlists, or choose Queue. Under Playlists, select a playlist name to see its tracks. Select a song to start there and keep the playlist as your playback context. The Play button beside a playlist starts the whole playlist. Spotify may restrict access to some track lists. The plus icon beside a track adds it to your active Spotify queue. The link icon beside the current song copies its Spotify URL. **Play** sends playback to an available Spotify Connect device. Open Spotify on a phone or computer and refresh devices if the list is empty. Controls depend on device capabilities. **In tab** loads an official Spotify embed, which may offer previews only. Removing the widget stops the embed. Spotify Connect playback can continue independently.

**Web Player controls** work separately. Choose **Web Player** from setup, then **Allow Spotify**. Open the Spotify Web Player, sign in there and start a song. Keep the player tab open. The card shows the current title, artist, album image and elapsed time. Playback buttons mirror the controls Spotify makes available. The arrow brings the player to the front.

**Recent** opens a local list of up to eight tracks or episodes seen in this browser. Selecting a title opens it in Spotify. When the player is closed, **Reopen track** opens the last track. Spotify controls whether playback starts automatically and whether the position is restored. Use Library for phone or computer controls.

The Web Player permission covers open.spotify.com. Library separately requests accounts.spotify.com and api.spotify.com. Artwork loads from i.scdn.co. Listening history is excluded from exports. Removing the card hides it. Turn off **Settings → Privacy and access → Spotify Web Player** to stop monitoring and erase the list. Reload the player if Spotify changes accounts or the controls stop responding.

### Keyboard shortcuts

| Key | What it does |
| --- | --- |
| `/` or just start typing | Search |
| `Enter` | Open the top match |
| `Shift` + `Enter` | Search the web |
| `←` `→` | Move between apps in the dock |
| `↑` | Open the app drawer (Drawer style) |
| `Esc` | Close the drawer, a menu or Notes |
| `⌘/Ctrl` + `N` | New note (in Notes) |
| `⌘/Ctrl` + `D` | Star the note (in Notes) |

## Acknowledgements

- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) runs the depth model in the browser
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) (Apache-2.0) powers the 3D Wallpaper Engine
- [Open-Meteo](https://open-meteo.com/) for free weather data
- [Oswald](https://fonts.google.com/specimen/Oswald) and [Inter](https://rsms.me/inter/) fonts (SIL Open Font License)

## License

Copyright (c) 2026 Rahul Codes. See [MIT License](LICENSE).

### Planning widgets

Choose **+ → Widgets → Habit Tracker**. Name a habit and click any of the last seven days to mark or undo a check-in. The streak counts consecutive days through today or yesterday. Add another card for each habit.

Choose **+ → Widgets → Countdown**. Enter an event and date, then select **Save**. The card shows days remaining, Today, or days elapsed. Select **Edit** to change the event. Both widgets use local calendar dates and save with your layout. They require no account or extra permissions.

### To-do

New lists use Glass. Use Appearance to switch themes. The header shows daily completions and a daily progress ring. Wide lists have filter tabs and narrow lists use a dropdown. Use the + in the header to add tasks.

Open **+ → Widgets → To-do**. Use **+** to add a task, then **•••** beside it to set priority, a category, due date, repeat schedule, reminder and subtasks. The checkbox outline indicates high (red), medium (orange) or low (blue) priority. Check off subtasks in task details and save. **Start Pomodoro** saves the task and starts an unused timer or adds one when space permits.

**Today** includes overdue tasks. **Upcoming** contains future tasks. **Completed** shows retained tasks. The Remove setting discards finished tasks after completion. Undo is available briefly after checking or deleting a task. The daily count is per list. Drag tasks to reorder within the existing starred and completed groups.

Daily, weekly and monthly repeats create the next future occurrence on completion. Reminders follow the same interval. BetterTab uses Chrome alarms and requests optional notification access when setting a reminder. Notifications can display task text on the desktop and depend on Chrome running and system notification settings. Dates use local time.

### Moving the clock and resizing To-do

Drag the large clock or date in any direction. Press Escape during a drag to cancel or double-click the clock to restore the wallpaper's original position. Each profile remembers its position for each wallpaper. A moved clock appears in front of the scenery. The small top-bar clock stays in the bar.

Drag a To-do edge or corner to resize it. Drag its header to move it. Right-click → Appearance offers preset sizes in rows × columns, including 5×4 and full-height 6×4. Leave enough free grid cells for the new size.

### Spotify and To-do together

Add both widgets in grid mode. Right-click either → **Appearance → Spotify left · To-do right** to place unlocked cards at full height when both sides are clear. **Lock position** prevents accidental dragging and resizing. Select Glass to adjust opacity and blur separately for each card.

In To-do, enter a task such as `Gym tomorrow at 6pm`. English date suffixes include today, tomorrow, weekday names and YYYY-MM-DD. Due times use local time. Set **Notify me** separately for a desktop reminder. Use **•••** to edit inside the card, or expand the subtask count to check steps directly. Swipe right from the check circle to finish a task. Drag the text to reorder. Daily progress counts today's completions against those completions plus unfinished overdue, due-today and unscheduled tasks.

In Spotify Library, open a playlist and type a track or artist name to search successive pages. Results keep the original playlist positions. Queue supports filtering, refresh and skipping the current song on the connected device. Spotify controls which playlists and queued tracks are available.

### Landscape photography

The following built-in photographs are packaged locally. Each was resized and JPEG-compressed for display and thumbnails. Separate foreground masks provide the clock effect. The individual photo licenses below apply to these assets.

- **Vestrahorn** — [Vestrahorn at sunset (3-41 pm)](https://commons.wikimedia.org/wiki/File:Vestrahorn_at_sunset_(3-41_pm)_-_Flickr_-_G%C3%A9rard_Cachon.jpg) by Gérard Cachon, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- **Moraine Lake** — [Moraine Lake](https://commons.wikimedia.org/wiki/File:Moraine_Lake_-_36964910112.jpg) by Andrea Belvedere, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- **Aurora** — [Aurora borealis over Eielson Air Force Base, Alaska](https://commons.wikimedia.org/wiki/File:Aurora_borealis_over_Eielson_Air_Force_Base%2C_Alaska.jpg) by Senior Airman Joshua Strang, U.S. Air Force, public domain in the United States.
- **Kirkjufell** — [Kirkjufell in Iceland](https://commons.wikimedia.org/wiki/File:Kirkjufell_in_Iceland.jpg) by Anjali Kiggal. The photo and its resized versions and mask are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
