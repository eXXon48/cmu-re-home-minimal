# cmu-re-home-minimal

A Home screen layout for the Mazda Connect CMU150 head unit with the Revised skin. Home becomes a
large clock with the date and one now-playing line, above a row of five round buttons for the
main-menu entries; the focused entry's name is shown under the row. While the layout is shown,
the status-bar clock is hidden (it still takes taps).

Requires the Revised skin with `revised-home` 2 or later. Only one Home layout can be installed at
a time; removing it brings the drum back.

## Controls

| Input | Action |
|---|---|
| Knob turn, tilt left or right | Move the focus to the previous or next entry (wraps around) |
| Knob press | Open the focused entry |
| Tilt up | Move the focus to the status bar |
| Tap a button | Focus it; tap the focused button to open it |

## Now playing

The line under the date shows the first installed Home widget of Entertainment that supports the
`line` shape. It is hidden while there is none or the widget reports itself unavailable.

## Development

- Unit tests: `node test/minimal.js`
- Preview check (local, needs the stock baseline and a built Revised skin project):
  `REVISED_SKIN=<skin project> sh test/sim.sh`. It installs the test widgets from `test/widgets`
  and this layout into the SDK preview, drives Home with knob keys and taps, and saves a
  screenshot to `.revised/minimal.png`.

Icons: [Tabler Icons](https://tabler.io/icons) (MIT).

## License

PolyForm Shield 1.0.0, see [LICENSE](LICENSE).
