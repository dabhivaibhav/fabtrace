# FabTrace

Root cause, change watch and 8D reports for PCB fabricators, inside Jira.

![FabTrace](docs/images/01_title.jpg)

**Demo video (4:55):** https://youtu.be/XIfrg2xc73g

**Install FabTrace (Jira and Confluence):** [installation link](https://developer.atlassian.com/console/install/e1647a9e-5b54-469e-8af5-0d18efd67a4a?signature=AYABeJrT%2BF%2F1iofBpXVP%2BbxVl7MAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucByZzfVs0pxRzHMLiaLnUG5QAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDENHCd%2By1OIfliWjfgIBEIA7sX7EZrGOl%2BturzbMxykl2Ku%2Fz8GNo8%2BUXCKoNkzAXAC%2BhjmYEtBaxUa6FchM7cAHUjaPptATk5AAafgAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFg23A8a%2F6KR1zu9nd2SThLAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMLBArhP60KC%2BIcEo9AgEQgDtS0QtHWpp23ZT5jcin03zf72C8O6n2YJt1SHtt%2BzGMiATEqpLqfCTsv1v8ZCfuCmoQraQR0rpCU2XbngAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXRV4p6gecmj6ngkHjDZz6sAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzvrQZopfGd%2BDuxAAACARCAOxfGFxybrQI2zog4FtxZMGqD9rU%2BKTZxOVZnxj8KzYhxYc6qde8VtNcsij9AG0zv2%2Fsuf1LNI0l%2FubgcAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGskyyJmzGFW2sjGkIE38Mj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJGbTHv%2Bf77EPgcrfyU8WBaXaS%2BymkwG%2FC%2BJKOBkd3xRWTlFPjX5%2FOpOqyqV8DBNXPTJ7LjiW%2FmAkgNhD3RuOrgDB4%3D&product=confluence&product=jira)

FabTrace is an Atlassian Forge app built for Codegeist 2026. It turns the nonconformances (NCRs), lot travelers and process changes a PCB fab already records into answers, without anyone having to ask:

- **Likely common cause.** On every NCR, compares the last 30 days of the same defect and shows what the failures share (machine, material lot, shift, part number) and how much more often than normal.
- **Change watch.** Every process change is watched: first pass yield on that machine or material before vs after, plus failures that share it, even downstream in another department.
- **Escape trace.** When a customer finds a defect on a lot, lists the other lots that ran on the same machine since its last change, or used the same material lot, with what may have shipped.
- **Order risk.** Works out which lots are now short of good pieces and how many panels to remake.
- **8D report.** One click publishes a pre-filled, industry-format 8D (D0 to D8, IS / IS NOT, 6M, 5 Whys) to Confluence.
- **Rovo agent.** The FabTrace Root Cause Analyst answers in plain words from the same deterministic results.

### More it does

- **Finds escape points.** It flags failures that got past an inspection step (PCBFAB-18: over-etch escaped AOI and was caught at electrical test), and the 8D gets an escape root cause path next to the occurrence path.
- **Checks spec vs measured.** The NCR form has the characteristic, nominal, tolerance and worst measured value, with a live "8 µm below spec" check as you type.
- **Keeps the clock.** Containment due in 1 day, root cause in 10 working days, closure in 30 days, with DUE SOON and OVERDUE tags on the panel and in the 8D.
- **Flags MRB.** A "use as is" disposition reminds you it needs MRB approval and customer authorization.
- **Spots weak machines before anyone files a report.** It compares first pass yield of each machine with the rest of its department.
- **Shows the fab-wide Pareto.** The agent's trends action ranks defects by pieces lost in the last 30 days and lists lots at risk.
- **Comes with a PCB defect library.** 31 defects across 12 departments, from imaging to electrical test, each with the usual causes, how to check each one, and fixes that usually work.

## Screenshots

| | |
|---|---|
| ![Common cause](docs/images/02_common_cause.jpg) | ![Change watch](docs/images/03_change_watch.jpg) |
| ![Escape trace](docs/images/04_escape_trace.jpg) | ![8D report](docs/images/05_8d_report.jpg) |
| ![Rovo agent](docs/images/06_rovo_agent.jpg) | |

See [docs/FabTrace_Why_It_Matters.md](docs/FabTrace_Why_It_Matters.md) for why this matters to US PCB fabs.

## Test it in 2 minutes

You need a site with Jira and Confluence. Rovo is needed only for the agent.

1. Install FabTrace from the [installation link](https://developer.atlassian.com/console/install/e1647a9e-5b54-469e-8af5-0d18efd67a4a?signature=AYABeJrT%2BF%2F1iofBpXVP%2BbxVl7MAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucByZzfVs0pxRzHMLiaLnUG5QAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDENHCd%2By1OIfliWjfgIBEIA7sX7EZrGOl%2BturzbMxykl2Ku%2Fz8GNo8%2BUXCKoNkzAXAC%2BhjmYEtBaxUa6FchM7cAHUjaPptATk5AAafgAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFg23A8a%2F6KR1zu9nd2SThLAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMLBArhP60KC%2BIcEo9AgEQgDtS0QtHWpp23ZT5jcin03zf72C8O6n2YJt1SHtt%2BzGMiATEqpLqfCTsv1v8ZCfuCmoQraQR0rpCU2XbngAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXRV4p6gecmj6ngkHjDZz6sAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzvrQZopfGd%2BDuxAAACARCAOxfGFxybrQI2zog4FtxZMGqD9rU%2BKTZxOVZnxj8KzYhxYc6qde8VtNcsij9AG0zv2%2Fsuf1LNI0l%2FubgcAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGskyyJmzGFW2sjGkIE38Mj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJGbTHv%2Bf77EPgcrfyU8WBaXaS%2BymkwG%2FC%2BJKOBkd3xRWTlFPjX5%2FOpOqyqV8DBNXPTJ7LjiW%2FmAkgNhD3RuOrgDB4%3D&product=confluence&product=jira), on both Jira and Confluence.
2. In Jira, create a Kanban space (use a test space: the sample adds 29 work items to it).
3. Create one work item, for example "NCR: over-etch on lot L24-1203", and open it.
4. Find the **FabTrace** panel on the work item. If it is hidden, open it from the app button at the top of the work item. Click **Try it with sample fab data** and wait about 30 seconds.
5. Now look around:
   - **The work item itself:** the likely common cause (Etcher 2), the process change before it, Do next and "Why we think so".
   - **"Process change: Etcher 2 temperature setpoint raised"** (Done column): the change watch, yield before vs after.
   - **"Process change: core lot C-5521 ..."** (Done column): failures downstream in Drilling.
   - **"Lot traveler L24-1197 ..."** (In Progress column): the SHORT warning and the **Escape trace** tab.
   - Back on your work item, click **Publish 8D report** and pick any Confluence space.
6. Open Rovo, choose the **FabTrace Root Cause Analyst** agent and ask:
   - "Which process changes hurt yield this month?"
   - "A customer found over-etch on lot L24-1197. Which other lots should we check?"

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
