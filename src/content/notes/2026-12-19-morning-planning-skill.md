---
title: My daily brief has grown into a morning planning skill
slug: morning-planning-skill
draft: false
pubDate: 2026-12-19
---

Back in August last year I wrote about [building a daily brief for AI](/notes/daily-brief-for-ai/). It's a script which runs in a GitHub Action every morning and dumps a load of info into a public Markdown file which can then be read in any Claude session. It's made nearly 500 of them since, and I've just given it [a proper overhaul](https://github.com/dannysmith/morning-briefing-generator). Here's [a recent one](https://github.com/dannysmith/morning-briefing-generator/blob/main/dailybriefs/2026-12-19.md) if you wanna see what it produces now.

It does weather, tides etc much as it used to, but the news stuff is much improved:

- It now grabs stories from the BBC's front page in the order **they've** ranked them.
- It also grabs their daily recap of the day's newspapers and uses that pretty much verbatim as a summary of what the papers are saying today.
- It grabs the top five stories on [Techmeme](https://www.techmeme.com/).
- It looks for anything new from the YouTube channels, podcasts and blogs I follow.
- It finds the most-liked Bluesky posts about a few topics I care about.

There's still **no AI involved in any of this** – it's just boring old code which checks whether there's anything new, grabs it and adds a Markdown doc to the repo.

## The accompanying skill

The bit that _does_ need AI is deciding which of it I should care about, so I've also added a `morning-planning` [skill](https://github.com/dannysmith/morning-briefing-generator/blob/main/skill/SKILL.template.md) to my Claude account which reads the latest brief, checks my calendar and [my last few daily notes](/notes/claude-daily-log/), and gives me a somewhat sane briefing. It then helps me work out a plan for the day and eventually adds that to my daily note in Obsidian.

Because it's an account skill it works anywhere Claude does, including on my phone and in voice mode as well as on my laptop.

I'll see how it goes over the next few weeks!
