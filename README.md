# AI Connect support demo

A customer support portal for a made-up headphone brand, Kestrel Audio. A customer describes a problem, and the
assistant finds their order, walks them through the right fix and, if that fails, arranges a simulated replacement
once they approve it.

Answers run on the visitor's own AI account through [AI Connect](https://github.com/tensorpass/aiconnect). The site
supplies the tools and the business rules, and holds no AI provider key.

**Try it:** https://kestrel-audio.netlify.app

**Stack:** React and Vite on Netlify; Node.js, Express and Postgres on Railway; TypeScript throughout.

![The support page, with headphones at the centre of rings of sound](docs/images/support.png)

## Try it in two minutes

1. Open the site and press **Get help** beside Maya, then **It will not charge**.
2. Choose an AI if the site asks for one.
3. Say that the steps did not help, and approve the replacement. Its case number appears on the page.
4. Open **Developer view** at the bottom of the page to see each tool call.

The assistant asks before it acts:

![An approval card that names the item, the email and the problem](docs/images/approval.png)

| The approved replacement | The developer view |
| --- | --- |
| ![A case number in the chat and on the page](docs/images/case.png) | ![Each tool call with its result](docs/images/developer.png) |

The AI's words in these pictures are scripted, as in the browser tests. The orders, rules and case come from the real
backend.

## What it is meant to show

- An AI assistant completing a business process, not only answering questions.
- Rules enforced by the server, whatever the model says.
- Customer approval before any action.
- Tools that do not depend on one AI provider, since each visitor brings their own.
- A developer view showing each tool call, its result and how long it took.

## Run it

You need Node.js 24 or later.

```bash
npm install
npm run dev
```

The site is at http://localhost:5173 and the backend at http://localhost:3001.

To talk to the assistant, connect an AI account in the chat: ChatGPT, Claude and others through the AI Wallet browser
extension, or an OpenRouter account with no install. TensorPass accounts and free answers also need a site key; copy
`frontend/.env.example` to `frontend/.env.local` and add it there.

Then press **Get help** beside a sample customer. Maya's headphones can be replaced, Tom's earbuds are out of warranty,
and Diego's were already replaced.

The backend creates and fills its own database in `backend/.data`. `npm run db:reset -w backend` puts it back to its
starting point; stop the backend first.

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:browser` and `npm run build` are the checks each pull
request runs. The browser tests use a scripted model, so they need no AI account; run
`npx playwright install chromium` once before them. `npm run lint` checks the formatting too, and `npm test` fails when
too little of the code is covered.

The tests in `e2e/wallet` install a small extension that stands in for AI Wallet, with a window of its own to approve
the site. They follow a visitor who connects it, asks, acts, and changes their mind in the wallet.

The backend's tests run on a Postgres inside the test process. To run them on a real server too, as CI does, set
`TEST_DATABASE_URL` to its address before `npm test -w backend`. Each test file makes a database of its own there and
removes it.

## Design

Read [the architecture](docs/ARCHITECTURE.md) for the design and the reasons behind it, and
[the findings](docs/AI_CONNECT_FINDINGS.md) for the AI Connect bug met on the way. To put it online, follow
[the deployment steps](docs/DEPLOYMENT.md). Pull requests go into `develop`, and `main` holds what has been released.

## Known limits and next steps

- **Identity:** an order number and its email are enough to see an order. A real shop would need customers to sign in,
  and the server to check who approved an action.
- **Real models:** the automated tests use scripted replies. Comparing OpenAI and Claude models on the same
  conversations is still to be done.
- **Tool list:** the chat reads the tool list for each question and sends it with nearly every request to the AI, roughly
  900 tokens for these five tools. With many more, I would keep a copy and offer only the tools a task needs.
- **Conversation history:** earlier messages and tool results are sent again, so a long chat costs more. Guide search
  returns three sections at most to limit this. Next, I would summarise older messages and drop old tool results.
- **Request limits:** these are counted in memory, which suits one server. Several would need a shared store.
- **Guide search:** it matches words, not meaning, so an unusual way of describing a problem can find nothing.

## How AI was used

I built this with Claude Code, which wrote most of the code, tests and documents under my direction. I chose the project
and what it should do, and made the decisions along the way.

All customers, orders and products are fictional. Nothing is shipped, charged or sent.
