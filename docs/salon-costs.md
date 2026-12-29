# NELAVUDARI monthly operating scenarios · 28 December 2026

Run node audit/salon-costs.cjs offline. Budget today is EUR 0. No subscription, account eligibility, throughput or launch approval is implied. These are illustrative USD monthly list prices before taxes, with a shared deployment. Unrounded values are summed before display.

| Paying salons | Credits | Database | Hosting | Files | Email | AI | Monitoring | Backup | Total USD | USD/salon |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|10|136|25|0|0|0.27|0|20|0.15|45.42|4.54|
|100|428|30|9|0|2.70|0|20|0.72|62.42|0.62|
|500|1724|77.38|20|0|13.50|9.95|20|3.31|144.14|0.29|
|1000|3344|130.50|33|0|27|18.20|20|6.55|235.25|0.24|
|5000|16304|478|126|8.52|135|84.20|20|32.45|884.17|0.18|

- [Supabase](https://supabase.com/pricing) Pro 25 including 10 compute credit. Assumed Micro, Small, Medium, Large, 2XL respectively. Disk 2 GB plus 50 MB per salon. Per salon 100 MB each database egress and files. Disk above 8 GB at 0.125, egress above 250 GB at 0.09, files above 100 GB at 0.0213 per GB. Assumes invited users within included MAU.
- [Netlify](https://www.netlify.com/pricing/) follows the infrastructure scenario of 816 one-second 1 GB ticks per day, two deploys, 120 bookings per salon per month, 10 requests each and 0.15 GB web traffic per salon. Assumes shared credits, 98 fixed credits plus traffic and requests. Check actual site count, function duration and commercial terms. At 1 GB per salon, 5000 salons exceed the published standard tiers. The script returns a quote flag instead of silently assuming unlimited use.
- [SES outbound](https://aws.amazon.com/ses/pricing/) reference only, 240 notices plus 30 logins per salon times 0.10 per thousand, no attachments. This is not a Brevo quote or provider switch. Confirm separate sender eligibility and quotas before delivery.
- [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) 1500 Neurons per salon per month spread evenly, daily shared allowance 10000 and USD 0.011 per extra thousand. Assumes paid Workers access if needed. Includes the [Workers minimum](https://developers.cloudflare.com/workers/platform/pricing/) of USD 5 monthly when that plan is needed. No external actions. Local fallback only at zero budget.
- [Healthchecks](https://healthchecks.io/pricing/) Business 20 monthly for shared scheduled jobs. [R2](https://developers.cloudflare.com/r2/pricing/) seven full encrypted DB copies, rounded up GB, 10 GB included, prospective rate 0.0185. Excludes media copies, extra API operations, restore bandwidth and cross-provider export traffic.
- Excludes payment fees, SMS, VAT, support, legal work, HA replicas, fiscal hardware, burst overages and transactional email compliance tooling. Reprice after measuring p95, real usage, regional requirements and authentication volume. No tier is a capacity guarantee.

## 29 December sensitivity exercise

Call portfolio(n,compute,{eurPerUsd:1,reserve:.25}) from audit/salon-costs.cjs using the five scenarios. A synthetic conversion factor of one and 25% contingency give monthly EUR equivalents of 56.77, 78.03, 180.17, 294.06 and 1105.21 respectively. This is neither a live exchange rate nor a vendor quote. At one GB per salon the last hosting estimate remains unknown. 

Four staff, 120 five-day views per salon each month, no cache hits. First-load client RPC volume changes from 2400 to 480 per salon for full-window navigation, but database day evaluations stay at 2400. A single day can become five evaluations. At a hypothetical 25% hit rate the volume becomes 360 calls and 1800 day evaluations. Measure real traces before adjusting prices or the edge limit. These counts do not reduce the hosting assumptions above.
