<h1 align="center">Zaun</h1>

<p align="center"><b>Your games, your friends and your communities, with no accounts, no tracking and no company in the middle.</b></p>

<p align="center"><a href="https://zaunchat.github.io/docs/">Documentation</a> · <a href="https://github.com/zaunchat/zaun-community">Run a community</a> · <a href="https://github.com/zaunchat/zaun-bot">Build a bot</a></p>

---

Most chat apps start by asking who you are: a phone number, an email, a username. Then
every message you send passes through one company's servers, and that company decides what
happens to it.

Zaun doesn't ask. It's built on [SimpleX](https://simplex.chat), a messaging network with
**no user identifiers at all**. Your friends find you through a one-time link instead of a
username, and the relays that carry messages can't tell who is talking to whom. Every
connection is end-to-end encrypted with a **post-quantum** key exchange, so traffic recorded
today stays private even against a future quantum computer.

Everything here is open source, written in Rust, and licensed AGPL-3.0 or GPL-3.0 (the bot SDKs
are MIT/Apache-2.0).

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

### 🏰 [zaun-community](https://github.com/zaunchat/zaun-community): communities you host yourself

Communities with channels, roles, moderation, voice and history, on top of SimpleX.

A community is run by **`zaun-host`**, one small program you run yourself, on a home PC, a
cheap VPS or a Raspberry Pi. It needs **no domain, no open port and no public IP**: it only
connects out to SimpleX relays. The public relays carry the traffic, and the host is just a
program and a SQLite file. Up to 1 000 members fit on a Raspberry Pi 4; a 4-core VPS serves
10 000.

- **Channels and categories:** history, edits, replies, reactions, search with filters, and
  custom emoji and stickers.
- **Files that don't live on the host:** attachments go to SimpleX's file relays, encrypted,
  and expire there, unless a member with the right permission keeps them.
- **Voice channels:** encrypted end to end, and relayed by default so members never learn
  each other's IP addresses.
- **Roles and permissions:** with per-channel overrides and a rank order.
- **Moderation:** probation for newcomers, bans, timeouts, reports, an audit log, and a
  lockdown switch for raids.
- **Keys you keep:** every command is signed with a hybrid **Ed25519 + ML-DSA-65** key. The
  owner holds a recovery key, root keys rotate safely, and a community can move to a new host
  without members rejoining.

One command to run your own:

```sh
docker run -d --name zaun-host --restart unless-stopped \
  -v zaun-host:/var/lib/zaun-host ghcr.io/zaunchat/zaun-host
```

### 🤖 [zaun-bot](https://github.com/zaunchat/zaun-bot): bots that run inside your host

Bots are sandboxed WebAssembly components that run **inside your own `zaun-host`**: no bot
server to rent, and no third party between your community and its bots. They only get what
the owner approves at install.

- **SDKs for Rust and TypeScript**, and `zbot` to build, pack and inspect them.
- **Slash commands, buttons and forms**, direct messages, storage, timers, and web requests
  limited to the sites the owner allows.
- **Music and voice:** a bot can join a voice channel and play audio.
- **Moderation:** a bot can review posts before they're delivered, and kick or time out.

Bots are shared through [zaun-registry](https://github.com/zaunchat/zaun-registry): signed,
reviewed catalogues such as [official-bots](https://github.com/zaunchat/official-bots) and
[community-bots](https://github.com/zaunchat/community-bots), which a host verifies before
it installs anything.

### 🧩 [zaun-client](https://github.com/zaunchat/zaun-client): build apps on Zaun

A library for Zaun communities: join, post, upload files, moderate and talk in voice
channels over post-quantum SimpleX connections, with a local cache and permission checks.
It comes as a Rust crate and as a JavaScript/WebAssembly package for browsers, Node.js and
Bun, with end-to-end encrypted voice in the browser.

### 📚 [Documentation](https://zaunchat.github.io/docs/)

Guides, examples and API reference for hosting, bots and the client library, also as plain
Markdown and `llms.txt` for AI tools.

## How it compares

| | Typical chat platform | Zaun |
|---|---|---|
| Sign up | phone number, email or username | nothing, just a link |
| Who runs the servers | one company | relays anyone can run, plus your own host |
| Who can see who talks to whom | the company | not the relays: only your own host knows its members |
| Encryption | often only in transit | post-quantum: end to end with friends, to the host in communities |
| Bots | on someone else's servers | inside your own host, sandboxed |
| If the company shuts down | your community goes with it | you run the host yourself |

## Honest status

Zaun is young and moving fast.

- **Usable today (pre-1.0):** the game library, and private chat and calls with friends.
- **Working, still early:** communities (protocol, engine and host), voice channels, hosted
  bots and the bot registry, and the client library in Rust and JavaScript. All of it is
  tested end to end against real SimpleX relays running locally.
- **In progress:** communities inside the app; pinned messages, profile pictures and
  automatic moderation rules.
- **In communities:** channel messages are encrypted on the way to the host, but the host
  can read them. That's what lets one small host serve a large community. Whoever runs the
  host is trusted, and you can always run it yourself.
