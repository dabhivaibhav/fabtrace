# FabTrace: why it matters for US PCB fabs

## The problem

US PCB fabrication is small and under pressure. Its share of world production fell from over 30% in 2000 to about 4% (IPC figures, reported by IPC and ITIF). The shops that are left are mostly small and mid-size. Much of their work is high-mix and high-reliability: avionics, defense, medical and industrial boards.

These shops have the same quality job as a giant fab: find out why boards fail, contain it, and answer the customer. But they have fewer engineers to do it.

Today that work looks like this:

- Nonconformances are written up by different people on different shifts. Nobody sees that five of them share one machine.
- A setpoint gets changed on a Friday. Nobody connects it to the scrap that starts on Monday.
- A customer calls about a bad lot. Someone spends a day digging through travelers to find which other lots ran on the same machine.
- The 8D report is typed from scratch, days late.

## What FabTrace does

FabTrace runs inside Jira, where many fabs already track their work. It turns NCRs, lot travelers and process changes into answers, with no one having to ask.

1. **Finds the common cause.** On every new NCR it compares the last 30 days of the same defect. It shows what the failures share (machine, material lot, shift, part number) and how much more often than normal.
2. **Change watch.** Every process change is watched automatically. FabTrace compares first pass yield on that machine or material before and after the change. It also counts failures that share it, including failures that show up later in a different department. In the sample, a new core lot looks fine in Multilayer, but FabTrace flags 3 drilling failures downstream that trace back to it.
3. **Escape trace.** When a customer finds a defect, FabTrace lists every other lot that ran on the same machine since its last change, or used the same material lot. It shows which lots may have shipped and which can still be held. This is the list a fab needs inside the first 24 hours.
4. **Order risk.** From the lot travelers it works out which lots will now be short of good pieces, and how many panels to remake.
5. **Writes the 8D.** One click publishes an industry-format 8D to Confluence, pre-filled with D2 IS / IS NOT, containment, the 6M causes with the one to check first, and the evidence. Blank fields are left for the team, not invented.
6. **Remembers past fixes.** If the same defect on the same line was fixed before, it shows the root cause and fix from last time.

A Rovo agent sits on top, so an engineer can ask "which process changes hurt yield?" or "a customer found over-etch on L24-1197, what else should we check?" in plain words.

## How it is different from pasting data into a chatbot

- **Nobody has to ask.** A chatbot only knows what you paste into it. FabTrace runs on every NCR and every change as soon as it is recorded.
- **Same answer every time.** The analysis is fixed rules with the evidence shown: counts, shares and dates. That is what an auditor under AS9100 or IATF 16949 expects. The AI only explains the result and never makes up the numbers.
- **The data stays in your own Jira.** FabTrace runs on Atlassian's platform and sends nothing to an outside server. That matters for avionics and defense work, where job data is often export-controlled and suppliers face cybersecurity rules such as NIST SP 800-171 and CMMC.
- **It acts on the result.** It writes the 8D, links the evidence, sets the deadlines and lists the lots to hold. A chat answer is where FabTrace starts, not where it ends.

## Why it can grow

- **Small and mid-size US fabs** need the quality discipline of a big fab without a big quality team or an expensive MES project. FabTrace starts with the Jira they may already have.
- **Defense and avionics suppliers** are being pushed toward trusted, traceable supply chains (IPC-1791, NDAA Section 224). Fast lot traceability and documented root cause are part of that.
- **The engine is general.** The same approach fits PCB assembly, machining and any other lot-based process. Only the defect library changes.

## What comes next

- Feed machine data in automatically from AOI, electrical test and etch logs, instead of typing it.
- Watch process drift with SPC before scrap happens, not after.
- Map free-text defect write-ups to standard IPC-A-600 defect classes, so patterns are not hidden by different wording.

## Sources

- IPC: [Flaws in US approach to electronics manufacturing](https://www.electronics.org/news-release/flaws-us-approach-electronics-manufacturing-require-urgent-changes-or-nation-will-grow)
- ITIF: [Fact of the week: US share of the PCB market](https://itif.org/publications/2022/07/11/fact-of-the-week-us-share-of-the-pcb-market)
- Wiley: [DoD considers certification framework for printed circuit boards](https://www.wiley.law/alert-DoD-Considers-Certification-Based-Framework-for-Restricting-Certain-Printed-Circuit-Boards-in-Defense-Systems)
- IPC: [IPC-1791 trusted supplier standard](https://www.ipc.org/TOC/IPC-1791D-TOC.pdf)
- DoD CIO: [About CMMC](https://dodcio.defense.gov/cmmc/About)
