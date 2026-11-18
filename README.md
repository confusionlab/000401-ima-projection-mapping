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

The latest order stays on screen until the next order replaces it. It also comes back after a refresh or a reconnect.


| Key                 | Action                                          |
| ------------------- | ----------------------------------------------- |
| `F` / double-click  | Fullscreen                                      |
| `C`                 | Calibrate: drag the 4 corners onto the surface  |
| `1`–`4` + arrows    | Nudge a corner by 1 px (hold Shift for 10 px)   |
| `R`                 | Reset corners                                   |
| `T`                 | Play a test animation                           |

The browser saves the corner positions, so they're still there after a reload.

## Menu

Edit `public/menu.json`. Each item has an `id`, a `name`, an `emoji`, and a `color` (the glow on the display). To use a picture instead of an emoji, add `"image": "/img/latte.png"` and put the file in `public/img/`.
