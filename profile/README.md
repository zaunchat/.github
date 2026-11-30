<h1 align="center">Zaun</h1>

<p align="center"><b>Your games, your friends and your communities, with no accounts, no tracking and no company in the middle.</b></p>

---

Most chat apps start by asking who you are: a phone number, an email, a username. Then
every message you send passes through one company's servers, and that company decides what
happens to it.

Zaun doesn't ask. It's built on [SimpleX](https://simplex.chat), a messaging network with
**no user identifiers at all**. Your friends find you through a one-time link instead of a
username, and the relays that carry messages can't tell who is talking to whom. Every
connection is end-to-end encrypted with a **post-quantum** key exchange, so traffic recorded
today stays private even against a future quantum computer.

Everything here is open source, written in Rust, and licensed AGPL-3.0 or GPL-3.0.

## The projects

### 🎮 [zaun-app](https://github.com/zaunchat/zaun-app): games and friends on Linux

A game library where every Windows game runs in its own sandbox, with chat built in.

- **Each game in its own box:** Proton inside a bubblewrap sandbox, with internet,
  microphone, camera and folders switched on one at a time.
- **Friends without accounts:** add someone with a QR code or a link. They can use Zaun or
  any SimpleX Chat app.
- **Voice calls and game sharing:** call a friend with one click, through a relay by
  default, so they never learn your IP address. Or stream one game's window, never your
  whole screen.
- **An in-game overlay:** chats and calls over a fullscreen game, with nothing injected
  into the game.

### 🏰 [zaun-community](https://github.com/zaunchat/zaun-community): communities without a central server

Discord-style communities on top of SimpleX: channels, roles, moderation and history.

A community is run by **`zaun-host`**, one small program you run yourself, on a home PC, a
cheap VPS or a Raspberry Pi. It needs **no domain, no open port and no public IP**: it only
connects out to SimpleX relays. That is why running one costs next to nothing: the
public relays carry the traffic, and the host is just a program and a SQLite file.

- **Channels and categories:** history, edits, reactions and file attachments.
- **Voice channels:** encrypted end to end, and relayed by default so members never learn
  each other's IP addresses.
- **Roles and permissions:** Discord-style, with per-channel overrides and a rank order.
- **Moderation:** probation for newcomers, bans, timeouts, reports, an audit log, and a
  lockdown switch for raids.
- **Signed commands:** every command a member sends is signed with a hybrid
  **Ed25519 + ML-DSA-65** key, so signatures stay safe against quantum attacks too.

One command to run your own:

```sh
docker run -d --name zaun-host --restart unless-stopped \
  -v zaun-host:/var/lib/zaun-host ghcr.io/zaunchat/zaun-host
```

### 🧩 [zaun-client](https://github.com/zaunchat/zaun-client): build apps and bots

A Rust library for Zaun communities, like discord.js for Zaun: join, post, upload files,
moderate and talk in voice channels over post-quantum SimpleX connections, with a local cache
and permission checks. Bots can play music too: an audio player in the style of
`@discordjs/voice` plays Opus files directly and anything else through ffmpeg. It also comes as
a JavaScript/WebAssembly package for browsers, Node.js and Bun, with end-to-end encrypted
voice in Chromium-based browsers.

## How it compares

| | Typical chat platform | Zaun |
|---|---|---|
| Sign up | phone number, email or username | nothing, just a link |
| Who runs the servers | one company | relays anyone can run, plus your own host |
| Who can see who talks to whom | the company | not the relays: only your own host knows its members |
| Encryption | often only in transit | post-quantum: end to end with friends, to the host in communities |
| If the company shuts down | your community goes with it | you run the host yourself |

## Honest status

Zaun is young and moving fast.

- **Usable today (pre-1.0):** the game library, and private chat and calls with friends.
- **Working, still early:** the community protocol, engine and host, tested end to end
  against a real SimpleX relay running locally.
- **New, still early:** voice channels with end-to-end encrypted, post-quantum audio, and
  moving a community to a new host without members rejoining.
- **In progress:**
  - communities inside the app;
  - voice in the JavaScript build of `zaun-client` beyond Chromium: Firefox, Safari and
    Node.js.
- **In communities:** channel messages are encrypted on the way to the host, but the host
  can read them. That's what lets one small host serve a large community. Whoever runs the
  host is trusted, and you can always run it yourself.
