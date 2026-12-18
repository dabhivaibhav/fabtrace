# FabTrace: Privacy Policy

Last updated: December 18, 2026

FabTrace is an Atlassian Forge app for printed circuit board (PCB) fabricators. It finds the likely common cause of nonconformances in Jira, watches process changes, traces lots after a customer complaint, and on request publishes an 8D report to Confluence.

## What data the app reads

When a user opens a Jira work item, or asks the FabTrace Root Cause Analyst agent, the app reads, on that user's site only:
- FabTrace work items in the same Jira space (nonconformances, lot travelers and process changes), including their summary, status, labels and the FabTrace data recorded on them;
- the display names of the work item's reporter and assignee, so the 8D report can show who reported the problem;
- the list of Confluence spaces, so the user can choose where to publish.

## What data the app stores

FabTrace has no database of its own and does not use Forge storage. The fab data a user enters on the FabTrace panel (lot, equipment, material lot, defect, piece counts and similar) is saved as a property on that Jira work item, inside the customer's own Jira site. It stays there under the customer's control and is removed when the work item is deleted.

The app does not keep copies of any data outside Jira and Confluence, including user account IDs or names.

## What data the app writes

The app writes only when a user acts:
- **Save** on the panel stores the fab data on that work item and adds a FabTrace label.
- **Try it with sample fab data** creates example work items in the current Jira space and moves them to board columns.
- **Publish 8D report**, from the panel or the agent, creates a Confluence page in the space the user chose and adds a link to it on the Jira work item.

All of this lives in the customer's own Jira and Confluence sites and is controlled by the customer.

## Where the data goes

Nowhere outside Atlassian. The app runs entirely on Atlassian's Forge platform, makes no calls to external servers, and shares no data with third parties. It does not use analytics or tracking. The Rovo agent works inside Atlassian Rovo under Atlassian's own terms.

## Contact

Questions about this policy: https://www.linkedin.com/in/vaibhav-dabhi
