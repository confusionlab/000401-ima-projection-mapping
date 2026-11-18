# 000401-ima-projection-mapping
IMA Projection Mapping · Project Manager UUID: 95FC6F7F-F570-4345-94F8-78C4D379BFAD

A kiosk for ordering from the menu, plus a projection display that shows each order as it comes in. All devices on the same Wi-Fi stay in sync.

## Run

```sh
npm start          # or: PORT=8080 npm start
```

The terminal prints the LAN addresses, for example:

| Page    | URL                          | Use on                           |
| ------- | ---------------------------- | -------------------------------- |
| Kiosk   | `http://<ip>:3000/`          | Tablet or phone (touch)          |
| Display | `http://<ip>:3000/display`   | Computer connected to projector  |

There are no dependencies. You only need Node 18 or newer.

### Hot reload

Saving any file in `public/` (pages, `menu.json`, images) refreshes every open kiosk and display page. Saving `server.js` restarts the server, and the pages refresh once it's back. If the display is in the middle of an animation, it waits for that animation to finish before refreshing. Projection corner settings are kept.

## Display controls

The latest order stays still on screen until the next order replaces it. To change dishes, a 3D chrome cloche (three.js, bundled in `public/vendor/three`) comes down over the plate. The food swaps while it's covered, then the cloche tilts open and lifts away. A closing sound plays as it lands and an opening sound as it lifts (`public/sfx/`).

Browsers only play sound after the display page has been clicked or a key pressed once, so click the display or press `F` for fullscreen when you set it up. To skip that step entirely, start Chrome with `--autoplay-policy=no-user-gesture-required`. It also comes back after a refresh or a reconnect.


| Key                 | Action                                          |
| ------------------- | ----------------------------------------------- |
| `F` / double-click  | Fullscreen                                      |
| `C`                 | Calibrate: drag the 4 corners onto the surface  |
| `1`–`4` + arrows    | Nudge a corner by 1 px (hold Shift for 10 px)   |
| `R`                 | Reset corners                                   |
| `M`                 | Mask: show / hide the mask editor               |
| `T`                 | Play a test animation                           |

The browser saves the corner positions and the mask, so they're still there after a reload.

### Mask

The mask is a closed shape. Everything outside it is black, so you can black out parts of the surface. The cloche is drawn above the mask, so it's never cut off. Its layer is feathered at the edges, so it fades in and out at the edge of the projected image instead of being clipped. Press `M` to edit it:

- **Click** on an empty spot to add a point. After 3 points the shape closes.
- **Click a line** to insert a new point on it.
- **Drag** a point to move it.
- **Right-click** a point to delete it.
- **Backspace** clears the whole mask.

Press `M` again to hide the editor. The mask stays on.

## Menu

Edit `public/menu.json`. Each item has an `id`, a `name`, an `emoji`, and a `color` (the glow on the display). To use a picture instead of an emoji, add `"image": "/img/latte.png"` and put the file in `public/img/`.
