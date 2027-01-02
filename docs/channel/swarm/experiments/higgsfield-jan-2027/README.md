# AI video experiment, January 2027
Status: PLANNED, 2 Jan 2027. Nothing bought, generated or posted. Starts only on Himmy's yes.
This folder is copied to a public repo: no prices of ours, margins, budget, enquiry counts, customer details or other businesses' names here.

## What it should teach
1. Which model keeps a room still while a product goes on.
2. Whether a cheap 720p clip is good enough on a phone.
3. Whether AI voices and faces can carry Bengali.
4. Whether the same characters hold across two episodes.
5. Which style people watch: real-looking, drawn or story.

## Credits per second (higgsfield.ai pricing page and its estimate tool, 2 Jan 2027)
| Model | Now | From 4 Jan, 5:29 AM IST | Use |
|---|---|---|---|
| Kling 4.0, 1080p | 3.75 | 3.75 | main candidate |
| Kling 4.0, 720p | 2.5 | 2.5 | talking shots |
| Wan 3.0, 1080p | 3 | 3 | start and end frame control (reported, check on the page) |
| Muse Video 2, 720p only | 1 | 2.75 | cheap lane |
| Seedance 2.6 Flash, 1080p | 3 | 6 | candidate |
| Happy Wan, 720p | 2 | 3.5 | talking people |
| Kling 4.5, 1080p | 2.5 | 7.75 | drawn styles; not in the connector's list |
| Seedance 2.6, 1080p | 16 | 16 | one premium test only |
| Veo 3.1 Fast, 1080p | 4 | 4 | used 19 Dec; not the default |
The offer end date is on the official page. The "from 4 Jan" prices, and Kling 4.5's price today, come from one price-tracking site that earns commission; its Muse and Kling 4.5 figures match the discount percentages on the official page. Read the Generate button before every clip.
Stills: 0.75 credit at 2K. Voice line: about 0.3 credit.

## Order
See log.csv. One test at a time; the result of each picks the model for the next.

## Rules
- Still first, then an edited "after" still, then start and end frame video. Never prompt-only for a product shot.
- Two tries a shot. A third only if the fault is small and named. Then change model or cut the shot.
- No AI clip shows a product passing a test. No AI person is a customer, fitter or staff member. Story people are fictional and the end card says so.
- Say "general look", not "our design", unless the still came from a stocked item's catalogue photo.
- Nothing is posted without Himmy's yes on that video.

## Scoring (by hand; this is not the critic gate, which starts only when Himmy says)
Five checks, 0 to 2 each: room holds still, product looks true, hands and faces, first second, sound and Bengali.
Pass = 8 or more, with 2 on "product looks true". Then Himmy's word: post, fix or drop.

## How a result is saved
1. One row per video or model in log.csv, straight after scoring.
2. A prompt that passed goes under "Works" in prompts.md with model, seconds and tries. A prompt that failed twice goes under "Doesn't work" with the reason.
3. One line in swarm/lessons.md once Himmy has judged it.
4. Views and enquiries go in the private results file under raiia/experiments/, joined on test_id. When RAIIA is built it reads both files.
