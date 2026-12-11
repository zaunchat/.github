<h1 align="center">Zaun</h1>

<p align="center"><b>Own your communities. Keep your privacy. Answer to no platform.</b></p>

<p align="center">No accounts · No global identities · No hosting fees required · No central kill switch</p>

<p align="center"><a href="https://zaunchat.github.io/docs/">Documentation</a> · <a href="https://github.com/zaunchat/zaun-community">Run a community</a> · <a href="https://github.com/zaunchat/zaun-bot">Build a bot</a></p>

---

Imagine running a thousand-member community from a Raspberry Pi in your bedroom. No domain name, no public IP, no exposed ports, no monthly hosting bill, and no corporation with the power to delete it.

Imagine joining communities without giving anyone your email, phone number, or even your IP address.

Imagine installing bots as securely sandboxed applications instead of trusting somebody else's servers with your conversations.

**That's Zaun.**

An open-source gaming and communication ecosystem built in Rust, powered by [SimpleX](https://simplex.chat), and designed around privacy, censorship resistance, security and community ownership.

## Why Zaun?

### 🔒 You don't have a user ID

Most platforms associate everything you do with a permanent identity. Even many decentralized messengers identify users through public keys.

Zaun goes further.

SimpleX uses independent, unidirectional messaging queues instead of global user identifiers. Every relationship has separate cryptographic credentials, making network-wide identity tracking and social graph reconstruction significantly harder.

- No email or phone number.
- No registration or global username.
- No permanent network-wide identity.
- No central database of users.
- No direct exposure of your IP address to community hosts through messaging.

You connect through invitation links and QR codes. Community-specific cryptographic identities enable membership, permissions and moderation without requiring a global account.

### 🌍 No central kill switch

The internet was never supposed to belong to a handful of corporations.

Like Tor and BitTorrent, Zaun embraces decentralized infrastructure rather than relying on a single service provider.

There is no central community database, mandatory authentication server or platform-wide authority that controls every community.

A government cannot simply order Zaun to delete your community, because Zaun doesn't host it. A corporation cannot terminate your account, because you don't have one.

Even if the Zaun project disappears, independently operated communities can continue running.

Communities are cryptographically portable. Move to another machine or hosting provider while preserving members, roles, history and ownership, without asking everyone to rejoin.

Individual infrastructure can still be blocked or taken offline, but there is no universal off switch.

### 💸 Hosting costs almost nothing

Running your own community shouldn't require becoming a system administrator or paying monthly server bills.

`zaun-host` is a lightweight Rust program backed by SQLite. Run it on hardware you already own.

- Up to 1,000 members on a Raspberry Pi 4.
- Up to 10,000 members on a four-core VPS.
- No separate database server.
- No additional bot servers.
- No mandatory subscriptions.

These are project-reported capacity figures.

More importantly, hosting requires:

- **No public IP address.**
- **No domain name.**
- **No port forwarding.**
- **No TLS certificates to manage.**
- **No reverse proxy.**

The host establishes outbound connections to SimpleX relays, which handle message transport. It works behind NAT and CGNAT, including ordinary residential internet connections.

The community host itself doesn't need to expose a publicly accessible network service.

```sh
docker run -d --name zaun-host --restart unless-stopped \
  -v zaun-host:/var/lib/zaun-host ghcr.io/zaunchat/zaun-host
```

That's your community infrastructure. One container, on your hardware.

### 📁 Gigabyte-sized uploads without gigabyte-sized hosting bills

Zaun supports configurable file uploads of up to **1 GB per attachment**.

Instead of turning every community host into a file delivery server, attachments are encrypted and distributed through SimpleX's XFTP file relays.

By default, the host retains attachment metadata rather than storing the entire file. Files expire automatically unless explicitly retained by an authorized member.

A thousand members downloading the same file doesn't mean your Raspberry Pi has to transmit it a thousand times.

Large files. Minimal hosting overhead. No separate object storage subscription required.

### 🤖 Bots that you actually own

On conventional platforms, bots are externally hosted services. Installing one means introducing another party into your community's trust model.

Zaun replaces that architecture with **sandboxed WebAssembly components** running directly inside your community host through Wasmtime.

Each bot receives only the capabilities explicitly granted to it.

- No direct filesystem access.
- No environment variables or raw sockets.
- Internet access disabled by default.
- Explicitly approved network destinations.
- Configurable memory, CPU and storage limits.
- Restricted access to messages and moderation functions.

Every member can inspect a bot's permissions.

Bots use the WebAssembly Component Model and WIT interfaces, with SDKs for Rust and TypeScript. They communicate directly with the community engine, eliminating unnecessary network round trips.

Build moderation bots, music players, games, slash commands, interactive applications and more without renting another server.

Bot packages and registry catalogs are cryptographically signed. Updates requesting additional permissions require approval, and registries cannot remotely disable installed bots.

**Installing a bot should mean installing software, not trusting another company.**

### 🛡️ Security built into every layer

Zaun is designed around least privilege, cryptographic ownership and isolation.

- **Post-quantum messaging:** hybrid key exchange protects against harvest-now, decrypt-later attacks.
- **Hybrid signatures:** Ed25519 and ML-DSA-65 authenticate membership and community ownership.
- **Encrypted voice:** SFrame encryption with X-Wing hybrid key establishment.
- **IP privacy:** relayed voice and streaming connections hide participants' IP addresses from each other by default when relay infrastructure is available.
- **Sandboxed gaming:** Windows games run through Proton inside individual Bubblewrap sandboxes.
- **Signed software distribution:** cryptographically verified releases, bot packages and registry catalogs.
- **Owner-controlled recovery:** recovery keys, key rotation and authenticated community migration.

Privacy isn't a setting you enable. It is a property of the architecture.

## The ecosystem

### 🏰 [zaun-community](https://github.com/zaunchat/zaun-community)

Self-hosted communities over SimpleX.

Channels, categories, roles, permissions, message history, search, reactions, custom emoji, stickers, attachments, encrypted voice channels, moderation, audit logs and raid protection.

One lightweight host. Independent infrastructure. Your rules.

### 🎮 [zaun-app](https://github.com/zaunchat/zaun-app)

A Linux gaming launcher with private communication built in.

- Individually sandboxed Windows games through Proton and Bubblewrap.
- Granular network, microphone, camera and filesystem permissions.
- Private messaging compatible with SimpleX Chat.
- Voice calls and individual game-window streaming.
- An in-game overlay without code injection.

Your games shouldn't have unrestricted access to your computer, and your friends shouldn't need accounts to talk to you.

### 🤖 [zaun-bot](https://github.com/zaunchat/zaun-bot)

The development toolkit for sandboxed WebAssembly bots.

Rust and TypeScript SDKs, WIT interfaces, interactive components, voice playback, moderation, persistent storage and the `zbot` build and packaging tool.

### 📦 [zaun-registry](https://github.com/zaunchat/zaun-registry)

Cryptographically verified bot distribution through independently operated registries.

Explore [official-bots](https://github.com/zaunchat/official-bots) and [community-bots](https://github.com/zaunchat/community-bots), or operate your own registry.

### 🧩 [zaun-client](https://github.com/zaunchat/zaun-client)

Build your own clients and applications on top of Zaun.

Available as a Rust crate and a JavaScript/WebAssembly package for browsers, Node.js and Bun, including community management, messaging, attachments and encrypted voice.

### 📚 [Documentation](https://zaunchat.github.io/docs/)

Hosting guides, developer tutorials, examples and API references. Also available as plain Markdown and `llms.txt` for AI-assisted development.

## How Zaun compares

| | Conventional platforms | Zaun |
|---|---|---|
| Registration | Required | None |
| Global user identifiers | Yes | None |
| Central authority | Yes | None |
| Community ownership | Platform-dependent | Cryptographic, owner-controlled |
| Self-hosting | Rarely supported | Built in |
| Public IP required to host | Typically | No |
| Domain required | Often | No |
| Open ports required | Typically | No |
| Mandatory hosting fees | Often | None |
| File uploads | Platform-defined limits | Configurable up to 1 GB |
| Bots | Externally hosted services | Sandboxed local WASM |
| Post-quantum messaging | Uncommon | Built in |
| Community migration | Limited or unavailable | Supported |
| Central shutdown mechanism | Yes | None |
| Open source | Rarely | Yes |

## Honest status

Zaun is early-stage software with an ambitious architecture.

- **Usable today:** the Linux game library, private messaging and calls with friends.
- **Working, still early:** community protocol, hosting engine, voice channels, WebAssembly bots, signed registries and client SDKs.
- **In development:** community integration into the desktop application and additional community features.

The community stack is tested end to end against real, locally operated SimpleX relays.

Community channel messages are encrypted in transit to the host, but the host can read them. This is the current trust model that enables efficient moderation, search and large communities on modest hardware. Private conversations between friends are end-to-end encrypted.

Zaun reduces metadata exposure but does not guarantee absolute anonymity against compromised infrastructure or traffic analysis.

## Open source. Always.

The core projects are written in Rust and licensed under AGPL-3.0 or GPL-3.0. Bot SDKs are available under MIT/Apache-2.0.

No proprietary infrastructure is required to keep your community alive.

---

<p align="center"><b>The future of online communities shouldn't require permission from a corporation.</b></p>

<p align="center">Your hardware. Your keys. Your community.</p>
