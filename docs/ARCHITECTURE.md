# Architecture

Status: proposed, for review before the build. Checked against AI Connect 0.1.28.

## 1. Purpose

A customer says "my headphones won't charge". The assistant should:

1. Find their order.
2. Find the right troubleshooting guide and link to it.
3. If the steps fail, check whether they qualify for a replacement.
4. Ask for approval, then create a simulated replacement or support ticket.

**Not in scope:** real customer data, payments, emails, staff screens, user accounts, or a custom AI agent framework.

## 2. Overview

```mermaid
flowchart LR
    subgraph Browser
        UI[Support portal and chat]
        SDK[AI Connect<br/>conversation loop, guards, approval]
        TS[Traced tool source]
        DEV[Developer panel]
    end
    subgraph App["Next.js app on Vercel"]
        MCP["/api/mcp<br/>stateless MCP server"]
        RULES[Business rules]
        SEARCH[Guide search]
        DATA[(Fictional orders and guides)]
    end
    AI[Visitor's AI account<br/>OpenAI or Claude]

    UI --> SDK
    SDK <-->|messages and tool requests| AI
    SDK --> TS
    TS -->|MCP over HTTP| MCP
    TS -.->|calls and timings| DEV
    MCP --> RULES --> DATA
    MCP --> SEARCH --> DATA
```

The conversation loop runs in the browser, not on our server. Our server never calls an AI model and never receives
the conversation. It sees only the arguments of each tool call.

## 3. Components

| Component | Responsibility |
| --- | --- |
| Support portal | Pages for the store, the guides and the sample customers to try |
| Chat | AI Connect's React panel, with our instructions, approval rules and result cards |
| Traced tool source | Wraps AI Connect's MCP client to record each call, result, error and duration |
| Developer panel | Shows that record, and the provider and model where AI Connect reports them |
| MCP server | Validates input, limits requests, runs a tool and returns a clear result or error |
| Business rules | Plain functions deciding warranty and replacement eligibility, with no AI or HTTP code |
| Guide search | Splits guides by heading and ranks sections with BM25 keyword scoring |

## 4. Tools

| Tool | Input | Returns | Changes data |
| --- | --- | --- | --- |
| `lookup_order` | order number, email | items, purchase date, warranty end | No |
| `search_guides` | symptom, product (optional) | best sections with links | No |
| `check_replacement` | order number, email, item | eligible or not, with the reason | No |
| `request_replacement` | order number, email, item, fault | simulated case number | Yes, needs approval |
| `create_ticket` | email, summary, order number (optional) | simulated ticket number | Yes, needs approval |

AI Connect allows 6 model steps per question by default, the last without tools, and 8 tool calls. Search therefore
returns whole guide sections, so the model does not need a second call to read one.

## 5. Main flow

```mermaid
sequenceDiagram
    actor C as Customer
    participant P as Page (AI Connect)
    participant A as Customer's AI
    participant S as MCP server
    C->>P: My headphones won't charge (order, email)
    P->>A: question and tool list
    A-->>P: call lookup_order, search_guides
    P->>S: run both tools
    S-->>P: order, warranty, guide sections
    P->>A: results
    A-->>C: steps to try, with a link
    C->>P: I tried that, still dead
    P->>A: follow-up
    A-->>P: call check_replacement
    P->>S: check_replacement
    S-->>P: eligible, with the reason
    P->>A: result
    A-->>P: call request_replacement
    P->>C: approval card
    C->>P: approve
    P->>S: request_replacement
    S->>S: check eligibility again
    S-->>P: case number
    P->>A: result
    A-->>C: confirmation
```

## 6. Who enforces what

The model is treated as untrusted. It chooses which tool to call, but it cannot grant itself anything.

| Rule | Enforced by |
| --- | --- |
| Which tool to use, how to explain it | The model, guided by instructions |
| Showing a card before an action | AI Connect approval rules, in the browser |
| Order details need the matching email | Server |
| Replacement eligibility | Server, checked again when the replacement is requested |
| Valid input and request limits | Server |

**The approval card protects the customer from the model, not the server from an attacker.** It runs in the browser,
and anyone can call a public MCP address directly. That is acceptable here because actions are simulated and
the server repeats its checks. A production version would need signed-in customers, and could use AI Connect's second-factor approval
tokens, which the server can verify.

## 7. Failures

| Case | Behaviour |
| --- | --- |
| Wrong order number or email | One identical message for both, so nobody can test which orders exist |
| No matching guide | Says so and offers a ticket, without inventing steps |
| Not eligible | Gives the server's reason and offers a ticket |
| Customer declines | Nothing runs, and the assistant does not ask again unless told to |
| Tool error or timeout | Clear error in the chat and developer panel; actions are never retried automatically |
| Same action sent twice | Same case number returned (section 8) |

## 8. State and duplicates

The server stores nothing, which suits serverless hosting and means there is no visitor data to protect.

Browsers can resend a request when a connection drops, and AI Connect sends an idempotency key for this. Honouring
that key normally needs a database. Instead, a replacement's case number is calculated from the order and item with
a secret key, so repeating a request gives the same case. A ticket number is calculated from the idempotency key.

**Trade-off:** cases cannot be listed or tracked later. A real system would store them, with a unique constraint on
the key.

Order dates are set relative to today, so the in-warranty and expired examples keep working.

## 9. Security and privacy

- No AI provider key exists in the project. The TensorPass site key is public by design.
- The only server secret signs case numbers. It is kept in an environment variable.
- Inputs have strict schemas and length limits, and request bodies are capped.
- Requests are limited per visitor address. The counter is in memory, so on serverless hosting it is approximate; a
  shared store would make it exact.
- The page tells visitors to use the sample customers only. The AI provider receives the conversation, and AI
  Connect's docs say free answers may be used to train models.
- AI Connect's guards limit links to allowed hosts and mark tool results as data, not instructions.

## 10. OpenAI and Claude

The visitor picks the account and model in AI Wallet, so the page does not choose a provider or run both side by side.
The tools and instructions are identical for each. Free answers do not report which model replied, so comparisons
need a connected account.

## 11. Testing

| Level | Covers |
| --- | --- |
| Unit | Warranty limits, eligibility, case numbers, search ranking |
| MCP | Every tool through a real MCP client: valid, invalid, oversized and repeated calls |
| Browser | Full conversations with scripted model replies: approve, decline, tool failure, reload, mobile, keyboard |
| Model evaluation | About 15 conversations on one OpenAI and one Claude model, scored on tool choice, rule-following and links |

The first three run on every change without an AI account. The evaluation is run by hand, since it needs real accounts.

## 12. Decisions

| Decision | Reason | Alternative |
| --- | --- | --- |
| Support portal | AI Connect's own examples are bookshops | A store would look like a copy |
| Next.js, one app | Page and MCP server share an address, so no cross-origin setup; deploys to Vercel | Separate React and Node apps |
| AI Connect's own loop | It is what the demo exists to show | A custom loop or OpenCode |
| Keyword search | Small set of guides, no key or extra service, easy to test | Embeddings, if wording mismatches hurt results |
| No database | Nothing real to keep | Postgres, for real cases |

## 13. Planned layout

```text
app/            pages, chat and the /api/mcp route
components/     developer panel, result cards, approval details
lib/support/    business rules and fictional data
lib/guides/     guide content and search
lib/mcp/        tool definitions, limits, traced tool source
tests/          browser tests and model evaluation
```

## 14. Build order

1. Business rules, data and search, tests first.
2. MCP server and its tests.
3. Portal, chat, approval and developer panel.
4. Browser tests with scripted replies.
5. Checks with real OpenAI and Claude models.
6. Publish, after review.
