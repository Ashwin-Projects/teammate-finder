# Demo Script (3–5 min)

Seeded accounts, all with the **demo-only** password `password123`: `admin@example.com` (admin), `alice@example.com`, `bob@example.com`, `carol@example.com`, `david@example.com`.

## Before recording (from the repo root)
Ports **3000, 5000 and 5432** must be free (the frontend proxies to `localhost:5000`).
```bash
docker compose up -d --wait
cp backend/.env.example backend/.env
cd backend && npm install && npm run prisma:generate && npm run db:reset && npm run dev
# second terminal, from the repo root:
cd frontend && npm install && npm run dev      # open http://localhost:3000
```
**Reset between takes:** `cd backend && npm run db:reset` (wipes and re-seeds), then log in again and re-paste the helpers below.

Steps 4–6 use the API (no UI for them yet). In a Git Bash terminal, paste:
```bash
API=http://localhost:5000/api; GREEN=d3e0c0de-0000-4000-8000-000000000003
login() { curl -s "$API/auth/login" -H 'Content-Type: application/json' -d "{\"email\":\"$1@example.com\",\"password\":\"password123\"}"; }
field() { node -pe "JSON.parse(require('fs').readFileSync(0)).$1"; }
ADMIN=$(login admin | field token); ALICE=$(login alice | field token); BOB=$(login bob | field token); CAROL=$(login carol | field token)
BOB_ID=$(login bob | field user.id); CAROL_ID=$(login carol | field user.id)
```

## Shot list
1. **0:00 Signup/login.** Sign up a throwaway user at `/signup`, log out, then log in as Alice ("Demo Alice" button). *JWT auth.*
2. **0:30 Profile + AI summary.** Open Profile, show skills, click Generate AI summary. *Built-in fallback when no API key is set.*
3. **0:50 Matches.** Dashboard: Bob (~78%), Carol, David; click Bob for the score breakdown. *Ranked by skill/interest/competition overlap.*
4. **1:20 Admin approves.** On Competitions, Alice sees 2 competitions; the DRAFT *Green Tech Pair Ideathon* is hidden. Approve it:
   ```bash
   curl -s -X PATCH "$API/competitions/$GREEN/status" -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"status":"APPROVED"}'
   ```
5. **1:50 User joins.** Refresh Competitions as Alice: the ideathon appears (teams of up to 2). Click **Join** → "Joined". Bob and Carol join too:
   ```bash
   for T in $BOB $CAROL; do curl -s -X POST "$API/competitions/$GREEN/join" -H "Authorization: Bearer $T"; echo; done
   ```
6. **2:20 Competition team + size rule.** Alice creates a team with Bob (201), then tries to add Carol → *"Team exceeds the maximum team size of 2"*:
   ```bash
   curl -s -X POST "$API/team" -H "Authorization: Bearer $ALICE" -H 'Content-Type: application/json' -d "{\"name\":\"Green Tech Pair\",\"competitionId\":\"$GREEN\",\"memberIds\":[\"$BOB_ID\"]}"; echo
   TEAM=$(curl -s "$API/team" -H "Authorization: Bearer $ALICE" | field 'teams[0].id')
   curl -s -X POST "$API/team/$TEAM/members" -H "Authorization: Bearer $ALICE" -H 'Content-Type: application/json' -d "{\"userId\":\"$CAROL_ID\"}"; echo
   ```
7. **3:00 Live chat.** Alice in a normal window, Bob in a private window. Both open **Messages → Green Tech Pair** and send a message each way. *Realtime, members only, sender verified by the server.*
8. **3:40 AI team suggestions.** As Alice, open AI Suggestion Hub, describe "Climate-tech ideathon: an app that nudges students to save energy", generate. *Suggested roles, skills and strategy.*
9. **4:20 Wrap-up.** Next: team requirements, team-aware matcher, invitations.

After recording: `docker compose down` (add `-v` to delete the data).
