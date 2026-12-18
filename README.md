# FabTrace

Root cause, change watch and 8D reports for PCB fabricators, inside Jira.

FabTrace is an Atlassian Forge app built for Codegeist 2026. It turns the nonconformances (NCRs), lot travelers and process changes a PCB fab already records into answers, without anyone having to ask:

- **Likely common cause.** On every NCR, compares the last 30 days of the same defect and shows what the failures share (machine, material lot, shift, part number) and how much more often than normal.
- **Change watch.** Every process change is watched: first pass yield on that machine or material before vs after, plus failures that share it, even downstream in another department.
- **Escape trace.** When a customer finds a defect on a lot, lists the other lots that ran on the same machine since its last change, or used the same material lot, with what may have shipped.
- **Order risk.** Works out which lots are now short of good pieces and how many panels to remake.
- **8D report.** One click publishes a pre-filled, industry-format 8D (D0 to D8, IS / IS NOT, 6M, 5 Whys) to Confluence.
- **Rovo agent.** The FabTrace Root Cause Analyst answers in plain words from the same deterministic results.

See [docs/FabTrace_Why_It_Matters.md](docs/FabTrace_Why_It_Matters.md) for why this matters to US PCB fabs.

## Try it

1. Install the app on a Jira and Confluence site with Rovo.
2. Create a work item in a Kanban space, open the **FabTrace** panel and click **Try it with sample fab data**.
3. Open the work item, a process change ("Process change: Etcher 2 ...") and a lot traveler ("Lot traveler L24-1197 ...").

## Develop

```
npm install
npm test
forge deploy -e development
forge install
```

The analysis engine in `src/engine` is pure JavaScript with no Forge imports, so it is covered by `node --test`.

## Privacy

FabTrace sends no data outside Atlassian. See [PRIVACY.md](PRIVACY.md).

## License

MIT
