# Page setup pack — LookaSquare social pages · v1

**STATUS: v1, 2026-12-18 — Originex, on Himmy's ask (18 Dec, 19:08 IST call): build the shop's pages, he connects them right away, then the CMO posts directly after his approval (SPEC-03 §0, OD-15).**

**Himmy does:** opening each account, every login, password, code and verification, and accepting each platform's terms. **The swarm does not** open accounts or sign in anywhere. Everything below is text and specs for him to paste or follow. Image sizes and steps are from general platform guidance, not checked against each app today; follow what the app shows if it differs.

## 0. Before you start (10 min)

1. Use one dedicated LookaSquare email for brand contact and account recovery where the platform allows it. Don't make a shared login: manage the Facebook page and Instagram together in Meta Business Suite with your own personal access. WhatsApp Business uses the shop's own number. Turn on two-step sign-in everywhere.
2. Keep a short access record (platform, owner, backup person, recovery method; never passwords or codes).
3. Shop logo (square) and one good shop-front or sample photo ready.
4. Decide the one public phone number and the shop's timings (these also fill the brief's TO FILL list).

## 1. Names and handles to check

Use the same name everywhere so people find you. Check which is free, in this order:

1. `lookasquare`
2. `lookasquare.durgapur`
3. `lookasquare_dgp`
4. `lookasquare.official`

Display name everywhere: **LookaSquare · Flooring & Interiors, Durgapur** (Instagram allows a short name; use **LookaSquare Durgapur** if it's cut).

## 2. Instagram (professional account)

1. Create the account with the shop email, set the handle from §1.
2. Settings → Account type → switch to **Professional → Business**, category **Flooring store** (or **Home improvement** if that's not offered).
3. Profile photo: logo, square, at least 320 × 320 px; keep it readable inside a circle.
4. Bio (max 150 characters), pick one:
   - "LVT flooring in Durgapur. See samples at the shop; supply + fitting by our own team. মেঝে বদলান, ঘর বদলান। Message us 👇"
   - "LVT flooring · supply & fitting · Durgapur. Visit the shop or message us. नया फ़र्श, नया घर।"
5. Contact buttons: shop phone and email; link the WhatsApp Business number once §5 is done.
6. Link to the Facebook page in §3 (Accounts Centre / Meta Business Suite). **This link is what auto-posting needs (OD-15).**

## 3. Facebook page

1. From the Facebook account you'll manage it with, create a **Page**: name **LookaSquare**, category **Flooring store**.
2. Profile picture: logo, at least 320 × 320 px. Cover: about 1640 × 856 px, keep text in the middle (phones crop the sides). Shop front or an LVT room photo works.
3. About / intro (pick one):
   - "LookaSquare, Durgapur: LVT flooring to see at the shop, supplied and fitted by our own team. Quality checked before it leaves the shop. আসুন, দেখে যান।"
4. Add phone, email, timings, and WhatsApp button (after §5). Address only if you want walk-ins to find the shop.
5. Connect the Instagram account from §2 to this page.

## 4. Google Business profile

1. **First search Google Maps for LookaSquare.** If a profile already exists, reuse it, never make a second one (Google treats duplicates as a problem). Find out which Google account manages it. If you control that account, add your dedicated LookaSquare Google account as an owner (or manager for day-to-day), accept the invite and check the access works before changing anything; keep the current primary owner for now. If you have no access, use Google's request-access flow for that same profile.
2. Only if no profile exists: add **LookaSquare**, category **Flooring store**, with the shop's address. Google asks to **verify** (often a short video of the shop or a code), which can take a few days, so start it first.
3. On the existing or new profile, check the hours, category and phone number one by one.
4. Logo (square, about 720 × 720 px) and cover (about 1024 × 576 px); add 5–10 real photos: shop front, inside, LVT racks.
5. Description (up to 750 characters): "LookaSquare is a flooring and interiors shop in Durgapur. You can see and feel our LVT (luxury vinyl) flooring samples here before you choose, and our own team supplies and fits it. Every box is quality checked before it leaves the shop. Visit us or message us on WhatsApp."
6. Add timings, phone, and WhatsApp/messages. The map link from here fills the brief.

**Status, 25 Dec (Himmy's answer, relayed from his main chat):** the existing listing is managed from his older business Google account; the Facebook page and Instagram run on the LookaSquare Google account. The addresses stay out of this public repo. His main chat reports the listing now reads "LookaSquare Durgapur" with its 19 reviews; category edits were refused and are left alone for a few days.

## 5. WhatsApp Business

1. Install **WhatsApp Business** on the shop phone (the number from §0).
2. Business profile: name **LookaSquare**, category **Home improvement**, logo, the same description as §4 (short version), timings, email.
3. Catalogue: add the LVT finishes you show at the shop, one photo each (no stock claim until you clear it), no price unless you want one shown.
4. Greeting message: "Namaskar! Thanks for messaging LookaSquare. Tell us the room and roughly how many sq ft, and we'll help you pick the right LVT. নমস্কার! / नमस्ते!"
5. Away message (outside timings): "Thanks! The shop is closed right now. We'll reply when we open."
6. Labels: New enquiry · Measured · Quote sent · Won · Lost (matches Shop Desk stages).

## 6. After the pages exist (connects to the swarm)

1. Tell Originex the four names/handles and the map link; they go into the content brief (replacing TO FILL).
2. **OD-15, auto-posting:** Originex gives a short step list to connect the Instagram account and Facebook page to a Meta app; you do the logins and type the access token into Supabase secrets yourself (never in chat). Until that's done, Originex schedules approved Instagram and Facebook posts through Buffer (Himmy, 25 Dec): you connect the two accounts there once.
3. Google Business profile and WhatsApp status stay one-tap share (no posting API for them in v0).
4. Every post still waits for your final yes before it goes out, auto-posting or not.
