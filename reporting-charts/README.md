# Reporting And Charts

Implemented reports:
- Archived thesis count
- Pending approvals
- Originality averages
- Research categories
- Thesis volume per school year
- User activity monitoring
- Authenticated CSV export at `GET /api/reports/manuscripts.csv` for admins and faculty

The dashboard consumes the analytics endpoint for the summary charts. The
institution must still approve final report formats, retention periods, and
the evidence from usability evaluation.

The thesis-volume chart uses Chart.js and the existing `/api/analytics` `byYear`
data. Counts include all workflow statuses. It supports all returned school years,
integer count axes, tooltips, an empty state, and an accessible data table.
Chart instances are updated on refresh and cleared on sign-out.

Run `npm run build:charts` after editing `frontend/analytics-chart.mjs`.
The generated bundle is served locally from `frontend/assets/charts/`; it does
not require a chart CDN. Its build is separate from the React department tabs.
