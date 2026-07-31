# TechPoint

A daily tech-guessing game. One answer term a day, a company, a framework, an acronym, or a bit of dev slang, revealed through five hints that go from vague to obvious.

**Play today's term: [techpoint.van.codes](https://techpoint.van.codes)**

**Watch it get built: [YouTube walkthrough](https://youtu.be/_Mu2bZBo6mA?si=4pkn4rSEE6-KVUQj)**

## How it works

- Each day has one answer term and five ordered hints.
- You get five guesses, any length, no restrictions.
- Every guess reveals the next hint, plus a count: how many letters in your guess also appear in the answer, capped per letter by how many times it appears in the answer, so doubling up a letter can't inflate the score. No positions or colors are ever shown, just the count.
- Solve it and you get a shareable result card: guess count, the day's average, and one-tap sharing to X, your device's native share sheet, or a copy button.
- A new term rotates in automatically every night.

## Stack

- **[TanStack Start](https://tanstack.com/start/latest)**, React 19, server-rendered via Nitro
- **Postgres**, daily terms, hint sets, and guess history
- **Valkey**, today's live term and running stats, cached
- **[Zerops](https://zerops.io)**, hosting, managed Postgres and Valkey, and the daily rotation job

## Built with ZCP

This project was built end to end through **ZCP**, Zerops' control plane for AI coding agents, in conversation with Claude: provisioning Postgres and Valkey, writing the game logic and UI, wiring the daily rotation job, and deploying it, all from chat.

## Started from a recipe

The app started from Zerops' [TanStack Start Hello World recipe](https://app.zerops.io/recipes/tanstack-start-hello-world), the base SSR and Nitro scaffold, then grew into the actual game on top of it.

## Local development

```bash
npm install --ignore-scripts=false --min-release-age=0
npm run dev
```

Needs `DATABASE_URL` (Postgres) and `CACHE_URL` (Valkey) in the environment. See `zerops.yaml` for how those are wired on Zerops.
